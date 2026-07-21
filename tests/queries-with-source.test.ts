import { beforeEach, describe, expect, it } from "vitest";
import { buildSessionState } from "@/lib/session/seed";
import { dynamoDataSource } from "@/lib/data-source";
import { SessionDataSource } from "@/lib/data-source/session-source";
import { listAccounts } from "@/lib/queries/accounts";
import { listInvoices } from "@/lib/queries/invoices";
import { getDashboardMetrics } from "@/lib/queries/dashboard";

describe("queries against both sources", () => {
  let sessionDs: SessionDataSource;
  beforeEach(() => {
    sessionDs = new SessionDataSource(buildSessionState());
  });

  it("listAccounts returns 8 accounts from both sources", async () => {
    const a = await listAccounts(dynamoDataSource);
    const b = await listAccounts(sessionDs);
    expect(a.length).toBe(8);
    expect(b.length).toBe(8);
  });

  it("listInvoices returns 14 invoices from both sources", async () => {
    const a = await listInvoices(dynamoDataSource);
    const b = await listInvoices(sessionDs);
    expect(a.length).toBe(14);
    expect(b.length).toBe(14);
  });

  it("dashboard metrics match between sources", async () => {
    const a = await getDashboardMetrics(dynamoDataSource);
    const b = await getDashboardMetrics(sessionDs);
    expect(a.activeMrrCents).toBe(b.activeMrrCents);
    expect(a.totalInvoiceCount).toBe(b.totalInvoiceCount);
    expect(a.totalInvoiceAmountCents).toBe(b.totalInvoiceAmountCents);
  });
});
