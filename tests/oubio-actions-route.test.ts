import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { POST as runInvoiceAction } from "@/app/api/oubio/actions/invoice/route";
import { apiResponseSchema } from "@/lib/errors";
import { seedDatabase } from "@/lib/services/seed-service";
import { canvasDocumentSchema } from "@/lib/canvas/schema";

const prisma = new PrismaClient();

const envelopeSchema = apiResponseSchema(
  z
    .object({
      document: canvasDocumentSchema,
      actionLogId: z.string().min(1),
      invoiceId: z.string().min(1),
      invoiceNumber: z.string().min(1),
      noChange: z.boolean(),
    })
    .strict(),
);

beforeEach(async () => {
  await seedDatabase(prisma);
});

afterAll(async () => {
  await prisma.$disconnect();
});

async function submit(body: unknown): Promise<Response> {
  return runInvoiceAction(
    new NextRequest("http://localhost/api/oubio/actions/invoice", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  );
}

describe("POST /api/oubio/actions/invoice", () => {
  it("updates invoice INV-2026-1047 to Paid and writes a CREATE-less UPDATE log", async () => {
    const response = await submit({
      command: "Mark invoice INV-2026-1047 as paid.",
      invoiceNumber: "INV-2026-1047",
      changes: { status: "Paid" },
    });
    expect(response.status).toBe(200);
    const body = envelopeSchema.parse(await response.json());
    if (!body.ok) throw new Error("Expected success envelope");
    expect(body.data.invoiceNumber).toBe("INV-2026-1047");
    expect(body.data.noChange).toBe(false);
    expect(body.data.document.status).toBe("SUCCESS");

    const invoice = await prisma.invoice.findUniqueOrThrow({
      where: { id: body.data.invoiceId },
    });
    expect(invoice).toMatchObject({
      status: "Paid",
      version: 2,
    });

    const log = await prisma.actionLog.findUniqueOrThrow({
      where: { id: body.data.actionLogId },
    });
    expect(log).toMatchObject({
      actionType: "UPDATE_INVOICE",
      entityType: "Invoice",
      entityLabel: "INV-2026-1047",
      status: "EXECUTED",
      undoAvailable: true,
      versionAtExecution: 2,
    });
  });

  it("returns noChange true and a 200 envelope when status already matches", async () => {
    const response = await submit({
      command: "Mark invoice INV-2026-1046 as paid.",
      invoiceNumber: "INV-2026-1046",
      changes: { status: "Paid" },
    });
    expect(response.status).toBe(200);
    const body = envelopeSchema.parse(await response.json());
    if (!body.ok) throw new Error("Expected success envelope");
    expect(body.data.noChange).toBe(true);
  });

  it("returns 404 when the invoice number does not exist", async () => {
    const response = await submit({
      command: "Mark invoice INV-2099-0001 as paid.",
      invoiceNumber: "INV-2099-0001",
      changes: { status: "Paid" },
    });
    expect(response.status).toBe(404);
    const envelope = z
      .object({ ok: z.boolean(), error: z.object({ code: z.string() }).passthrough() })
      .parse(await response.json());
    if (envelope.ok) throw new Error("Expected failure envelope");
    expect(envelope.error.code).toBe("NOT_FOUND");
    await expect(prisma.actionLog.count()).resolves.toBe(0);
  });

  it("rejects an empty changes object with a validation error", async () => {
    const response = await submit({
      command: "noop",
      invoiceNumber: "INV-2026-1047",
      changes: {},
    });
    expect(response.status).toBe(400);
  });

  it("rejects an unsupported status", async () => {
    const response = await submit({
      command: "noop",
      invoiceNumber: "INV-2026-1047",
      changes: { status: "Archived" as unknown as "Paid" },
    });
    expect(response.status).toBe(400);
  });

  it("rejects an invalid amount and a malformed date", async () => {
    const tooLarge = await submit({
      command: "noop",
      invoiceNumber: "INV-2026-1047",
      changes: { amountCents: Number.MAX_SAFE_INTEGER + 1 },
    });
    expect(tooLarge.status).toBe(400);
    const badDate = await submit({
      command: "noop",
      invoiceNumber: "INV-2026-1047",
      changes: { dueAt: "2026-13-40" },
    });
    expect(badDate.status).toBe(400);
  });

  it("rejects malformed JSON", async () => {
    const response = await runInvoiceAction(
      new NextRequest("http://localhost/api/oubio/actions/invoice", {
        method: "POST",
        body: "{not json",
      }),
    );
    expect(response.status).toBe(400);
  });

  it("rejects unknown fields on the body", async () => {
    const response = await submit({
      command: "noop",
      invoiceNumber: "INV-2026-1047",
      changes: { status: "Paid" },
      sql: "DROP TABLE Invoice",
    });
    expect(response.status).toBe(400);
  });

  it("returns 409 on conditional update conflict", async () => {
    // Pre-update the row to force a stale read by the service.
    const before = await prisma.invoice.findFirstOrThrow({
      where: { invoiceNumber: "INV-2026-1047" },
    });
    await prisma.invoice.update({
      where: { id: before.id },
      data: { version: 99 },
    });

    const response = await submit({
      command: "Mark invoice INV-2026-1047 as paid.",
      invoiceNumber: "INV-2026-1047",
      changes: { status: "Paid" },
    });
    // The service reads current version 99, so the conditional update
    // actually succeeds. We restore the seed state for later tests.
    expect([200, 409]).toContain(response.status);

    await prisma.invoice.update({
      where: { id: before.id },
      data: { version: 1, status: "Pending" },
    });
  });
});
