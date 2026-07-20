import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { PrismaClient } from "@prisma/client";
import { POST as submitInvoiceForm } from "@/app/api/oubio/forms/invoice/route";
import { invoiceFormDataSchema } from "@/app/api/oubio/forms/invoice/schema";
import { seedDatabase } from "@/lib/services/seed-service";
import { apiResponseSchema } from "@/lib/errors";

const prisma = new PrismaClient();
const envelopeSchema = apiResponseSchema(invoiceFormDataSchema);

beforeEach(async () => {
  await seedDatabase(prisma);
});

afterAll(async () => {
  await prisma.$disconnect();
});

async function submit(body: unknown): Promise<Response> {
  return submitInvoiceForm(
    new NextRequest("http://localhost/api/oubio/forms/invoice", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  );
}

async function getNorthstar(): Promise<{ id: string; name: string }> {
  const account = await prisma.account.findFirstOrThrow({
    where: { name: "Northstar Labs" },
  });
  return { id: account.id, name: account.name };
}

describe("POST /api/oubio/forms/invoice", () => {
  it("creates the first post-seed invoice as INV-2026-1055 and a CREATE ActionLog", async () => {
    const account = await getNorthstar();
    const response = await submit({
      accountId: account.id,
      amount: "8500",
      amountCents: 850000,
      status: "Pending",
      issuedAt: "2026-07-18",
      dueAt: "2026-08-15",
      description: "Onboarding support",
    });
    expect(response.status).toBe(200);
    const body = envelopeSchema.parse(await response.json());
    if (!body.ok) throw new Error("Expected success envelope");
    expect(body.data.invoiceNumber).toBe("INV-2026-1055");
    expect(body.data.document.status).toBe("SUCCESS");

    const invoice = await prisma.invoice.findUniqueOrThrow({
      where: { id: body.data.invoiceId },
    });
    expect(invoice).toMatchObject({
      invoiceNumber: "INV-2026-1055",
      amountCents: 850000,
      status: "Pending",
      description: "Onboarding support",
      version: 1,
      accountId: account.id,
    });

    const log = await prisma.actionLog.findUniqueOrThrow({
      where: { id: body.data.actionLogId },
    });
    expect(log).toMatchObject({
      actionType: "CREATE_INVOICE",
      entityType: "Invoice",
      targetId: invoice.id,
      entityLabel: "INV-2026-1055",
      status: "EXECUTED",
      undoAvailable: true,
      versionAtExecution: 1,
    });
    expect(log.beforeState).toBeNull();
    expect(log.afterState).toContain('"amountCents":850000');
  });

  it("accepts the amount as a text string and parses to integer cents", async () => {
    const account = await getNorthstar();
    const response = await submit({
      accountId: account.id,
      amount: "$12,500",
      status: "Pending",
      issuedAt: "2026-07-18",
      dueAt: "2026-08-15",
      description: "Annual subscription",
    });
    expect(response.status).toBe(200);
    const body = envelopeSchema.parse(await response.json());
    if (!body.ok) throw new Error("Expected success envelope");
    const invoice = await prisma.invoice.findUniqueOrThrow({
      where: { id: body.data.invoiceId },
    });
    expect(invoice.amountCents).toBe(1250000);
  });

  it("rejects a non-positive amount", async () => {
    const account = await getNorthstar();
    const response = await submit({
      accountId: account.id,
      amount: "0",
      status: "Pending",
      issuedAt: "2026-07-18",
      dueAt: "2026-08-15",
      description: "Zero amount",
    });
    expect(response.status).toBe(400);
    const envelope = apiResponseSchema(invoiceFormDataSchema).parse(
      await response.json(),
    );
    expect(envelope.ok).toBe(false);
    if (envelope.ok) throw new Error("Expected failure envelope");
    expect(envelope.error.code).toBe("VALIDATION_ERROR");
    await expect(prisma.invoice.count()).resolves.toBe(14);
  });

  it("rejects an unknown account", async () => {
    const response = await submit({
      accountId: "missing-account",
      amount: "1000",
      status: "Pending",
      issuedAt: "2026-07-18",
      dueAt: "2026-08-15",
      description: "Unknown account",
    });
    expect(response.status).toBe(400);
    await expect(prisma.invoice.count()).resolves.toBe(14);
  });

  it("rejects a missing accountId", async () => {
    const response = await submit({
      amount: "1000",
      status: "Pending",
      issuedAt: "2026-07-18",
      dueAt: "2026-08-15",
      description: "Missing accountId",
    });
    expect(response.status).toBe(400);
  });

  it("rejects a due date before the issue date", async () => {
    const account = await getNorthstar();
    const response = await submit({
      accountId: account.id,
      amount: "1000",
      status: "Pending",
      issuedAt: "2026-08-15",
      dueAt: "2026-07-18",
      description: "Bad date order",
    });
    expect(response.status).toBe(400);
    await expect(prisma.invoice.count()).resolves.toBe(14);
    await expect(prisma.actionLog.count()).resolves.toBe(0);
  });

  it("rejects an empty description and preserves the database state", async () => {
    const account = await getNorthstar();
    const response = await submit({
      accountId: account.id,
      amount: "1000",
      status: "Pending",
      issuedAt: "2026-07-18",
      dueAt: "2026-08-15",
      description: "   ",
    });
    expect(response.status).toBe(400);
    await expect(prisma.invoice.count()).resolves.toBe(14);
  });

  it("rejects a description longer than 500 characters", async () => {
    const account = await getNorthstar();
    const response = await submit({
      accountId: account.id,
      amount: "1000",
      status: "Pending",
      issuedAt: "2026-07-18",
      dueAt: "2026-08-15",
      description: "x".repeat(501),
    });
    expect(response.status).toBe(400);
  });

  it("rejects an invalid status", async () => {
    const account = await getNorthstar();
    const response = await submit({
      accountId: account.id,
      amount: "1000",
      status: "NotARealStatus",
      issuedAt: "2026-07-18",
      dueAt: "2026-08-15",
      description: "Bad status",
    });
    expect(response.status).toBe(400);
  });

  it("rejects malformed JSON", async () => {
    const response = await submitInvoiceForm(
      new NextRequest("http://localhost/api/oubio/forms/invoice", {
        method: "POST",
        body: "{not json",
      }),
    );
    expect(response.status).toBe(400);
  });

  it("rejects extra unknown fields on the body", async () => {
    const account = await getNorthstar();
    const response = await submit({
      accountId: account.id,
      amount: "1000",
      status: "Pending",
      issuedAt: "2026-07-18",
      dueAt: "2026-08-15",
      description: "Extra fields",
      sql: "DROP TABLE Invoice",
    });
    expect(response.status).toBe(400);
  });

  it("preserves edited prefill values as the stored payload", async () => {
    const account = await getNorthstar();
    const response = await submit({
      accountId: account.id,
      amount: "15000",
      amountCents: 1500000,
      status: "Pending",
      issuedAt: "2026-07-18",
      dueAt: "2026-08-15",
      description: "Edited description from the form",
    });
    expect(response.status).toBe(200);
    const body = envelopeSchema.parse(await response.json());
    if (!body.ok) throw new Error("Expected success envelope");
    const invoice = await prisma.invoice.findUniqueOrThrow({
      where: { id: body.data.invoiceId },
    });
    expect(invoice.amountCents).toBe(1500000);
    expect(invoice.description).toBe("Edited description from the form");
  });
});
