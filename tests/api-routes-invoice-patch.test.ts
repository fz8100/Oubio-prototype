import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { PATCH as patchInvoice } from "@/app/api/invoices/[id]/route";
import { apiResponseSchema } from "@/lib/errors";
import { testData } from "./test-data";
import { setupTestSession, type RouteTestContext } from "./test-session";
import { getAppNow } from "@/lib/dates";
import { sessionStore } from "@/lib/session";
import { newId } from "@/lib/dynamo/ids";
import { ActionLogRepository } from "@/lib/dynamo/repositories/action-logs";

const envelopeSchema = apiResponseSchema(z.unknown());

let testSession: RouteTestContext;

beforeEach(async () => {
  sessionStore.evictAll();
  testSession = await setupTestSession();
});
afterEach(() => {
  testSession.evict();
});

describe("PATCH invoice API", () => {
  it("performs the exact Scenario F manual edit after a newer Oubio action", async () => {
    const invoice = await testData.invoices.findByNumber("INV-2026-1047");
    if (!invoice) throw new Error("Expected INV-2026-1047 in fixture");
    await testData.invoices.updateById(invoice.id, invoice.version, { status: "Paid" });
    const manualLog = ActionLogRepository.toItem({
      id: newId(),
      command: "Mark invoice INV-2026-1047 as paid.",
      actionType: "UPDATE_INVOICE",
      entityTypeValue: "Invoice",
      targetId: invoice.id,
      entityLabel: invoice.invoiceNumber,
      beforeState: null,
      afterState: null,
      versionAtExecution: 2,
      status: "EXECUTED",
      undoAvailable: false,
      failureReason: null,
      createdAt: getAppNow(),
      revertedAt: null,
    });
    await testData.actionLogs.create(manualLog);

    const updated = await testData.invoices.getById(invoice.id);
    if (!updated) throw new Error("Expected invoice after manual update");

    const responseRequest = await testSession.request(
      `http://localhost/api/invoices/${invoice.id}`,
      {
        method: "PATCH",
        body: JSON.stringify({
          accountId: invoice.accountId,
          description: invoice.description,
          amountCents: 1_125_000,
          status: "Paid",
          issuedAt: "2026-07-01",
          dueAt: "2026-07-22",
          expectedVersion: updated.version,
        }),
      },
    );
    const response = await patchInvoice(responseRequest, {
      params: Promise.resolve({ id: invoice.id }),
    });

    expect(response.status).toBe(200);
    const body = envelopeSchema.parse(await response.json());
    expect(body.ok).toBe(true);
    if (body.ok) {
      expect(body.data).toMatchObject({
        invoiceNumber: "INV-2026-1047",
        amountCents: 1_125_000,
        status: "Paid",
        version: updated.version + 1,
      });
    }
    await expect(testData.actionLogs.countAll()).resolves.toBe(1);

    const afterFirst = await testData.invoices.getById(invoice.id);
    if (!afterFirst) throw new Error("Expected invoice to exist after first patch");

    const staleRequest = await testSession.request(
      `http://localhost/api/invoices/${invoice.id}`,
      {
        method: "PATCH",
        body: JSON.stringify({
          accountId: invoice.accountId,
          description: invoice.description,
          amountCents: 1_080_000,
          status: "Pending",
          issuedAt: "2026-07-01",
          dueAt: "2026-07-22",
          expectedVersion: afterFirst.version - 1,
        }),
      },
    );
    const stale = await patchInvoice(staleRequest, {
      params: Promise.resolve({ id: invoice.id }),
    });
    expect(stale.status).toBe(409);
    await expect(testData.invoices.getById(invoice.id)).resolves.toMatchObject({
      amountCents: 1_125_000,
      status: "Paid",
      version: afterFirst.version,
    });
  });

  it.each([
    { issuedAt: "2026-02-30", dueAt: "2026-07-22" },
    { issuedAt: "2026-07-23", dueAt: "2026-07-22" },
  ])("rejects invalid date relationships: %o", async ({ issuedAt, dueAt }) => {
    const all = await testData.invoices.listAll();
    const invoice = all[0];
    if (!invoice) throw new Error("Expected at least one invoice");
    const request = await testSession.request(
      `http://localhost/api/invoices/${invoice.id}`,
      {
        method: "PATCH",
        body: JSON.stringify({
          accountId: invoice.accountId,
          description: invoice.description,
          amountCents: invoice.amountCents,
          status: invoice.status,
          issuedAt,
          dueAt,
          expectedVersion: invoice.version,
        }),
      },
    );
    const response = await patchInvoice(request, {
      params: Promise.resolve({ id: invoice.id }),
    });
    expect(response.status).toBe(400);
  });

  it("rejects a missing account and preserves the invoice", async () => {
    const all = await testData.invoices.listAll();
    const invoice = all[0];
    if (!invoice) throw new Error("Expected at least one invoice");
    const request = await testSession.request(
      `http://localhost/api/invoices/${invoice.id}`,
      {
        method: "PATCH",
        body: JSON.stringify({
          accountId: "missing-account",
          description: invoice.description,
          amountCents: invoice.amountCents,
          status: invoice.status,
          issuedAt: "2026-07-01",
          dueAt: "2026-07-22",
          expectedVersion: invoice.version,
        }),
      },
    );
    const response = await patchInvoice(request, {
      params: Promise.resolve({ id: invoice.id }),
    });
    expect(response.status).toBe(400);
    const after = await testData.invoices.getById(invoice.id);
    if (!after) throw new Error("Expected invoice to still exist");
    expect(after).toMatchObject({
      version: invoice.version,
      accountId: invoice.accountId,
    });
  });
});
