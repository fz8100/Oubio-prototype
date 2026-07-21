import { describe, expect, it } from "vitest";
import { buildSessionState } from "@/lib/session/seed";
import { SESSION_IDLE_MS, SESSION_MAX_AGE_SECONDS } from "@/lib/session/types";
import { ACCOUNTS, INVOICES } from "@/lib/dynamo/seed-data";

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe("buildSessionState", () => {
  it("creates the same number of accounts and invoices as the seed", () => {
    const state = buildSessionState();
    expect(state.accounts.size).toBe(ACCOUNTS.length);
    expect(state.invoices.size).toBe(INVOICES.length);
  });

  it("indexes every account by its seed name", () => {
    const state = buildSessionState();
    for (const acc of ACCOUNTS) {
      const id = state.accountIdByName.get(acc.name);
      expect(id).toBeDefined();
      const item = state.accounts.get(id!);
      expect(item?.name).toBe(acc.name);
    }
  });

  it("indexes every invoice by its seed number", () => {
    const state = buildSessionState();
    for (const inv of INVOICES) {
      const id = state.invoiceIdByNumber.get(inv.invoiceNumber);
      expect(id).toBeDefined();
      const item = state.invoices.get(id!);
      expect(item?.invoiceNumber).toBe(inv.invoiceNumber);
    }
  });

  it("places every invoice into its account's index set", () => {
    const state = buildSessionState();
    for (const inv of INVOICES) {
      const accountId = state.accountIdByName.get(inv.accountName);
      expect(accountId).toBeDefined();
      const ids = state.invoiceIdsByAccount.get(accountId!);
      expect(ids?.size ?? 0).toBeGreaterThan(0);
    }
  });

  it("emits a valid UUID v4 session id", () => {
    const state = buildSessionState();
    expect(state.id).toMatch(UUID_V4);
  });

  it("sets createdAt < expiresAt and a 30-minute idle window", () => {
    const state = buildSessionState();
    const created = new Date(state.createdAt).getTime();
    const expires = new Date(state.expiresAt).getTime();
    expect(expires - created).toBe(SESSION_IDLE_MS);
    expect(SESSION_IDLE_MS).toBe(SESSION_MAX_AGE_SECONDS * 1000);
  });
});
