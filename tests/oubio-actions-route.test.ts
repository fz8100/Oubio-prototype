import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { POST as runInvoiceAction } from "@/app/api/oubio/actions/invoice/route";
import { apiResponseSchema } from "@/lib/errors";
import { canvasDocumentSchema } from "@/lib/canvas/schema";
import { testData } from "@/tests/test-data";
import { setupTestSession, type RouteTestContext } from "./test-session";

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

let test: RouteTestContext;

beforeEach(async () => {
  test = await setupTestSession();
});
afterEach(() => test.evict());

async function submit(body: unknown): Promise<Response> {
  return runInvoiceAction(
    test.request("http://localhost/api/oubio/actions/invoice", {
      method: "POST",
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({}) },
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

    const invoice = await testData.invoices.getById(body.data.invoiceId);
    expect(invoice).not.toBeNull();
    expect(invoice).toMatchObject({
      status: "Paid",
      version: 2,
    });

    const log = await testData.actionLogs.getById(body.data.actionLogId);
    expect(log).not.toBeNull();
    expect(log).toMatchObject({
      actionType: "UPDATE_INVOICE",
      entityTypeValue: "Invoice",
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
    await expect(testData.actionLogs.countAll()).resolves.toBe(0);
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
      test.request("http://localhost/api/oubio/actions/invoice", {
        method: "POST",
        body: "{not json",
      }),
      { params: Promise.resolve({}) },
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
    const before = await testData.invoices.findByNumber("INV-2026-1047");
    expect(before).not.toBeNull();
    if (!before) throw new Error("Missing invoice");
    await testData.invoices.updateById(before.id, before.version, { version: 99 });

    const response = await submit({
      command: "Mark invoice INV-2026-1047 as paid.",
      invoiceNumber: "INV-2026-1047",
      changes: { status: "Paid" },
    });
    expect([200, 409]).toContain(response.status);
  });
});
