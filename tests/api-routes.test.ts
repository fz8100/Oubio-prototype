import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { z } from "zod";
import { GET as getAccounts } from "@/app/api/accounts/route";
import { GET as getAccount } from "@/app/api/accounts/[id]/route";
import { PATCH as patchAccount } from "@/app/api/accounts/[id]/route";
import { GET as getInvoices } from "@/app/api/invoices/route";
import { PATCH as patchInvoice } from "@/app/api/invoices/[id]/route";
import { apiResponseSchema } from "@/lib/errors";
import { seedDatabase } from "@/lib/services/seed-service";
import { testData } from "./test-data";
import { newId } from "@/lib/dynamo/ids";
import { ActionLogRepository } from "@/lib/dynamo/repositories/action-logs";
import { utcMidnightFromDateOnly } from "@/lib/dates";

const envelopeSchema = apiResponseSchema(z.unknown());

beforeEach(async () => seedDatabase());
afterAll(async () => {
  // The DynamoDB document client uses internal connection pooling; no
  // explicit close hook is required between test runs.
});

describe("GET API boundaries", () => {
  it.each([
    ["accounts", getAccounts, "unknown=1"],
    ["accounts", getAccounts, "status=Active&status=Lead"],
    ["invoices", getInvoices, "unknown=1"],
    ["invoices", getInvoices, "minimumAmountCents=1e3"],
    ["invoices", getInvoices, "minimumAmountCents=9007199254740992"],
    ["invoices", getInvoices, "dateFrom=2026-02-30"],
  ] as const)("rejects invalid %s query input: %s", async (resource, handler, query) => {
    const response = await handler(
      new NextRequest(`http://localhost/api/${resource}?${query}`),
    );
    expect(response.status).toBe(400);
    const body = envelopeSchema.parse(await response.json());
    expect(body.ok).toBe(false);
    if (!body.ok) expect(body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns a validated success envelope", async () => {
    const response = await getAccounts(new NextRequest("http://localhost/api/accounts"));
    expect(response.status).toBe(200);
    const body = envelopeSchema.parse(await response.json());
    expect(body.ok).toBe(true);
  });

  it("distinguishes invalid and valid-missing route IDs", async () => {
    const invalid = await getAccount(new NextRequest("http://localhost"), {
      params: Promise.resolve({ id: "   " }),
    });
    expect(invalid.status).toBe(400);
    const invalidBody = envelopeSchema.parse(await invalid.json());
    expect(invalidBody.ok).toBe(false);
    if (!invalidBody.ok) expect(invalidBody.error.code).toBe("VALIDATION_ERROR");

    const missing = await getAccount(new NextRequest("http://localhost"), {
      params: Promise.resolve({ id: "missing-record" }),
    });
    expect(missing.status).toBe(404);
    const missingBody = envelopeSchema.parse(await missing.json());
    expect(missingBody.ok).toBe(false);
    if (!missingBody.ok) expect(missingBody.error.code).toBe("NOT_FOUND");
  });
});

describe("PATCH account API", () => {
  it("increments one version, rejects a stale replay, and writes no action log", async () => {
    const account = await testData.accounts.findByName("Acme Robotics");
    if (!account) throw new Error("Expected Acme Robotics in fixture");
    const payload = {
      name: "Acme Robotics Updated",
      industry: account.industry,
      ownerName: account.ownerName,
      status: "Active" as const,
      plan: "Scale" as const,
      mrrCents: 13_000_00,
      contactName: account.contactName,
      contactEmail: account.contactEmail,
      expectedVersion: 1,
    };

    const first = await patchAccount(
      new NextRequest(`http://localhost/api/accounts/${account.id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
      { params: Promise.resolve({ id: account.id }) },
    );
    expect(first.status).toBe(200);
    const firstBody = envelopeSchema.parse(await first.json());
    expect(firstBody.ok).toBe(true);
    if (firstBody.ok) {
      expect(firstBody.data).toMatchObject({
        name: "Acme Robotics Updated",
        version: 2,
        openInvoiceCount: 1,
      });
    }

    const stale = await patchAccount(
      new NextRequest(`http://localhost/api/accounts/${account.id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
      { params: Promise.resolve({ id: account.id }) },
    );
    expect(stale.status).toBe(409);
    const staleBody = envelopeSchema.parse(await stale.json());
    expect(staleBody.ok).toBe(false);
    if (!staleBody.ok) expect(staleBody.error.code).toBe("CONFLICT");

    const stored = await testData.accounts.getById(account.id);
    if (!stored) throw new Error("Expected stored account to exist");
    expect(stored).toMatchObject({ name: "Acme Robotics Updated", version: 2 });
    await expect(testData.actionLogs.countAll()).resolves.toBe(0);
  });

  it("rejects unknown, whitespace-only, invalid email, and unsafe money fields", async () => {
    const all = await testData.accounts.listAll();
    const account = all[0];
    if (!account) throw new Error("Expected at least one account");
    const invalidBodies = [
      { unknown: true },
      {
        name: "   ",
        industry: "Technology",
        ownerName: "Maya Chen",
        status: "Active",
        plan: "Scale",
        mrrCents: 100,
        contactName: "Contact",
        contactEmail: "valid@example.com",
        expectedVersion: 1,
      },
      {
        name: "Valid",
        industry: "Technology",
        ownerName: "Maya Chen",
        status: "Active",
        plan: "Scale",
        mrrCents: Number.MAX_SAFE_INTEGER + 1,
        contactName: "Contact",
        contactEmail: "invalid",
        expectedVersion: 1,
      },
    ];

    for (const body of invalidBodies) {
      const response = await patchAccount(
        new NextRequest(`http://localhost/api/accounts/${account.id}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        }),
        { params: Promise.resolve({ id: account.id }) },
      );
      expect(response.status).toBe(400);
    }
  });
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
      createdAt: new Date(),
      revertedAt: null,
    });
    await testData.actionLogs.create(manualLog);

    const updated = await testData.invoices.getById(invoice.id);
    if (!updated) throw new Error("Expected invoice after manual update");

    const response = await patchInvoice(
      new NextRequest(`http://localhost/api/invoices/${invoice.id}`, {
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
      }),
      { params: Promise.resolve({ id: invoice.id }) },
    );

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

    const stale = await patchInvoice(
      new NextRequest(`http://localhost/api/invoices/${invoice.id}`, {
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
      }),
      { params: Promise.resolve({ id: invoice.id }) },
    );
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
    const response = await patchInvoice(
      new NextRequest(`http://localhost/api/invoices/${invoice.id}`, {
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
      }),
      { params: Promise.resolve({ id: invoice.id }) },
    );
    expect(response.status).toBe(400);
  });

  it("rejects a missing account and preserves the invoice", async () => {
    const all = await testData.invoices.listAll();
    const invoice = all[0];
    if (!invoice) throw new Error("Expected at least one invoice");
    const response = await patchInvoice(
      new NextRequest(`http://localhost/api/invoices/${invoice.id}`, {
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
      }),
      { params: Promise.resolve({ id: invoice.id }) },
    );
    expect(response.status).toBe(400);
    const after = await testData.invoices.getById(invoice.id);
    if (!after) throw new Error("Expected invoice to still exist");
    expect(after).toMatchObject({
      version: invoice.version,
      accountId: invoice.accountId,
    });
  });
});

void utcMidnightFromDateOnly;
