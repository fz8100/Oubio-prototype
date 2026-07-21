import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as submitInvoiceForm } from "@/app/api/oubio/forms/invoice/route";
import { invoiceFormDataSchema } from "@/app/api/oubio/forms/invoice/schema";
import { apiResponseSchema } from "@/lib/errors";
import { testData } from "@/tests/test-data";
import { setupTestSession, type RouteTestContext } from "./test-session";

const envelopeSchema = apiResponseSchema(invoiceFormDataSchema);

let test: RouteTestContext;

beforeEach(async () => {
  test = await setupTestSession();
});
afterEach(() => test.evict());

async function submit(body: unknown): Promise<Response> {
  return submitInvoiceForm(
    test.request("http://localhost/api/oubio/forms/invoice", {
      method: "POST",
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({}) },
  );
}

async function getNorthstar(): Promise<{ id: string; name: string }> {
  const account = await testData.accounts.findByName("Northstar Labs");
  if (!account) throw new Error("Northstar Labs not found in seed");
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

    const invoice = await testData.invoices.getById(body.data.invoiceId);
    expect(invoice).not.toBeNull();
    expect(invoice).toMatchObject({
      invoiceNumber: "INV-2026-1055",
      amountCents: 850000,
      status: "Pending",
      description: "Onboarding support",
      version: 1,
      accountId: account.id,
    });

    const log = await testData.actionLogs.getById(body.data.actionLogId);
    expect(log).not.toBeNull();
    expect(log).toMatchObject({
      actionType: "CREATE_INVOICE",
      entityTypeValue: "Invoice",
      targetId: body.data.invoiceId,
      entityLabel: "INV-2026-1055",
      status: "EXECUTED",
      undoAvailable: true,
      versionAtExecution: 1,
    });
    expect(log?.beforeState).toBeNull();
    expect(log?.afterState).toContain('"amountCents":850000');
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
    const invoice = await testData.invoices.getById(body.data.invoiceId);
    expect(invoice?.amountCents).toBe(1250000);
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
    const all = await testData.invoices.listAll();
    expect(all).toHaveLength(14);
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
    const all = await testData.invoices.listAll();
    expect(all).toHaveLength(14);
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
    const all = await testData.invoices.listAll();
    expect(all).toHaveLength(14);
    await expect(testData.actionLogs.countAll()).resolves.toBe(0);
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
    const all = await testData.invoices.listAll();
    expect(all).toHaveLength(14);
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
      test.request("http://localhost/api/oubio/forms/invoice", {
        method: "POST",
        body: "{not json",
      }),
      { params: Promise.resolve({}) },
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
    const invoice = await testData.invoices.getById(body.data.invoiceId);
    expect(invoice?.amountCents).toBe(1500000);
    expect(invoice?.description).toBe("Edited description from the form");
  });
});
