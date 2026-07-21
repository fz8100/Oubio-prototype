import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { GET as getAccounts } from "@/app/api/accounts/route";
import { GET as getAccount } from "@/app/api/accounts/[id]/route";
import { PATCH as patchAccount } from "@/app/api/accounts/[id]/route";
import { GET as getInvoices } from "@/app/api/invoices/route";
import { apiResponseSchema } from "@/lib/errors";
import { seedDatabase } from "@/lib/services/seed-service";
import { testData } from "./test-data";
import { setupTestSession } from "./test-session";
import { utcMidnightFromDateOnly } from "@/lib/dates";
import { sessionStore } from "@/lib/session";

const envelopeSchema = apiResponseSchema(z.unknown());

let testSession: Awaited<ReturnType<typeof setupTestSession>>;

beforeEach(async () => {
  await seedDatabase();
  sessionStore.evictAll();
  testSession = await setupTestSession();
});
afterEach(() => {
  testSession.evict();
});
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
    const request = await testSession.request(
      `http://localhost/api/${resource}?${query}`,
    );
    const response = await handler(request, { params: Promise.resolve({}) });
    expect(response.status).toBe(400);
    const body = envelopeSchema.parse(await response.json());
    expect(body.ok).toBe(false);
    if (!body.ok) expect(body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns a validated success envelope", async () => {
    const request = await testSession.request("http://localhost/api/accounts");
    const response = await getAccounts(request, { params: Promise.resolve({}) });
    expect(response.status).toBe(200);
    const body = envelopeSchema.parse(await response.json());
    expect(body.ok).toBe(true);
  });

  it("distinguishes invalid and valid-missing route IDs", async () => {
    const invalidRequest = await testSession.request("http://localhost");
    const invalid = await getAccount(invalidRequest, {
      params: Promise.resolve({ id: "   " }),
    });
    expect(invalid.status).toBe(400);
    const invalidBody = envelopeSchema.parse(await invalid.json());
    expect(invalidBody.ok).toBe(false);
    if (!invalidBody.ok) expect(invalidBody.error.code).toBe("VALIDATION_ERROR");

    const missingRequest = await testSession.request("http://localhost");
    const missing = await getAccount(missingRequest, {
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

    const firstRequest = await testSession.request(
      `http://localhost/api/accounts/${account.id}`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      },
    );
    const first = await patchAccount(firstRequest, {
      params: Promise.resolve({ id: account.id }),
    });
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

    const staleRequest = await testSession.request(
      `http://localhost/api/accounts/${account.id}`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      },
    );
    const stale = await patchAccount(staleRequest, {
      params: Promise.resolve({ id: account.id }),
    });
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
      const request = await testSession.request(
        `http://localhost/api/accounts/${account.id}`,
        {
          method: "PATCH",
          body: JSON.stringify(body),
        },
      );
      const response = await patchAccount(request, {
        params: Promise.resolve({ id: account.id }),
      });
      expect(response.status).toBe(400);
    }
  });
});

void utcMidnightFromDateOnly;
