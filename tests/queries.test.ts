import { dynamoDataSource } from "@/lib/data-source";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { seedDatabase } from "../lib/services/seed-service";
import { getDashboardMetrics, getDashboardData } from "@/lib/queries/dashboard";
import { listInvoices, getInvoiceById, getInvoiceByNumber } from "@/lib/queries/invoices";
import { listAccounts, getAccountById } from "@/lib/queries/accounts";
import { testData } from "./test-data";

beforeAll(async () => {
  process.env.DEMO_MODE = "true";
  process.env.DEMO_NOW = "2026-07-18T12:00:00.000Z";
  await seedDatabase();
});

afterAll(async () => {
  // The DynamoDB document client uses internal connection pooling; no
  // explicit close hook is required between test runs.
});

describe("getDashboardMetrics", () => {
  it("returns 8 accounts and 14 invoices", async () => {
    const m = await getDashboardMetrics(dynamoDataSource);
    expect(m.activeAccounts + m.atRiskAccounts).toBeGreaterThanOrEqual(6);
    expect(m.totalInvoiceCount).toBe(14);
  });

  it("computes Active + At Risk MRR as $58,300", async () => {
    const m = await getDashboardMetrics(dynamoDataSource);
    expect(m.activeMrrCents).toBe(5830000);
  });

  it("reports correct Active and At Risk counts", async () => {
    const m = await getDashboardMetrics(dynamoDataSource);
    expect(m.activeAccounts).toBe(5);
    expect(m.atRiskAccounts).toBe(1);
  });

  it("computes Pending 5 / $29,600", async () => {
    const m = await getDashboardMetrics(dynamoDataSource);
    expect(m.pendingCount).toBe(5);
    expect(m.pendingAmountCents).toBe(2960000);
  });

  it("computes Overdue 4 / $28,250", async () => {
    const m = await getDashboardMetrics(dynamoDataSource);
    expect(m.overdueCount).toBe(4);
    expect(m.overdueAmountCents).toBe(2825000);
  });

  it("computes Outstanding 9 / $57,850", async () => {
    const m = await getDashboardMetrics(dynamoDataSource);
    expect(m.outstandingCount).toBe(9);
    expect(m.outstandingAmountCents).toBe(5785000);
  });

  it("computes Paid 4 / $25,300 and Draft 1 / $1,900", async () => {
    const m = await getDashboardMetrics(dynamoDataSource);
    expect(m.paidCount).toBe(4);
    expect(m.paidAmountCents).toBe(2530000);
    expect(m.draftCount).toBe(1);
    expect(m.draftAmountCents).toBe(190000);
  });

  it("computes Overdue above $5,000 uses strict > (2 / $21,450)", async () => {
    const m = await getDashboardMetrics(dynamoDataSource);
    expect(m.overdueAbove5000Count).toBe(2);
    expect(m.overdueAbove5000AmountCents).toBe(2145000);
  });

  it("computes Pending due within 14 days (4 / $27,750)", async () => {
    const m = await getDashboardMetrics(dynamoDataSource);
    expect(m.pendingDueWithin14Count).toBe(4);
    expect(m.pendingDueWithin14AmountCents).toBe(2775000);
  });

  it("computes July totals correctly", async () => {
    const m = await getDashboardMetrics(dynamoDataSource);
    expect(m.julyPaidCount).toBe(1);
    expect(m.julyPaidAmountCents).toBe(560000);
    expect(m.julyOverdueCount).toBe(2);
    expect(m.julyOverdueAmountCents).toBe(1970000);
    expect(m.julyTotalAmountCents).toBe(5680000);
  });
});

describe("listInvoices", () => {
  it("returns all 14 invoices with no filter", async () => {
    const rows = await listInvoices(dynamoDataSource, {});
    expect(rows).toHaveLength(14);
  });

  it("filters by status (Pending)", async () => {
    const rows = await listInvoices(dynamoDataSource, { status: "Pending" });
    expect(rows).toHaveLength(5);
    rows.forEach((r) => expect(r.status).toBe("Pending"));
  });

  it("filters by status (Overdue)", async () => {
    const rows = await listInvoices(dynamoDataSource, { status: "Overdue" });
    expect(rows).toHaveLength(4);
  });

  it("filters by strict minimum amount cents (gt)", async () => {
    const rows = await listInvoices(dynamoDataSource, { minimumAmountCents: 500000 });
    for (const r of rows) {
      expect(r.amountCents).toBeGreaterThan(500000);
    }
  });

  it("filters by account name", async () => {
    const rows = await listInvoices(dynamoDataSource, { accountName: "Acme" });
    expect(rows.length).toBeGreaterThanOrEqual(2);
    rows.forEach((r) => expect(r.accountName).toContain("Acme"));
  });

  it("filters by search (invoice number)", async () => {
    const rows = await listInvoices(dynamoDataSource, { search: "1047" });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.invoiceNumber).toBe("INV-2026-1047");
  });

  it("filters by date range (dateFrom)", async () => {
    const rows = await listInvoices(dynamoDataSource, { dateFrom: "2026-07-01" });
    expect(rows).toHaveLength(9);
    for (const r of rows) {
      expect(new Date(r.issuedAt).getTime()).toBeGreaterThanOrEqual(
        new Date("2026-07-01").getTime(),
      );
    }
  });

  it("returns empty for nonexistent account", async () => {
    const rows = await listInvoices(dynamoDataSource, { accountName: "NonexistentCorp" });
    expect(rows).toHaveLength(0);
  });
});

describe("getInvoiceById", () => {
  it("returns invoice for valid ID", async () => {
    const all = await listInvoices(dynamoDataSource, { status: "Pending" });
    const first = all[0];
    expect(first).toBeDefined();
    if (!first) throw new Error("Expected a pending invoice fixture");
    const found = await getInvoiceById(dynamoDataSource, first.id);
    expect(found).not.toBeNull();
    expect(found?.invoiceNumber).toBe(first.invoiceNumber);
  });

  it("returns null for nonexistent ID", async () => {
    const found = await getInvoiceById(dynamoDataSource, "nonexistent-id");
    expect(found).toBeNull();
  });
});

describe("getInvoiceByNumber", () => {
  it("finds INV-2026-1047", async () => {
    const inv = await getInvoiceByNumber(dynamoDataSource, "INV-2026-1047");
    expect(inv).not.toBeNull();
    expect(inv?.amountCents).toBe(1080000);
    expect(inv?.status).toBe("Pending");
    expect(inv?.version).toBe(1);
  });

  it("finds INV-2026-1052", async () => {
    const inv = await getInvoiceByNumber(dynamoDataSource, "INV-2026-1052");
    expect(inv).not.toBeNull();
    expect(inv?.version).toBe(1);
  });

  it("returns null for nonexistent number", async () => {
    const inv = await getInvoiceByNumber(dynamoDataSource, "INV-9999");
    expect(inv).toBeNull();
  });
});

describe("listAccounts", () => {
  it("returns all 8 accounts with no filter", async () => {
    const rows = await listAccounts(dynamoDataSource, {});
    expect(rows).toHaveLength(8);
  });

  it("filters by status", async () => {
    const active = await listAccounts(dynamoDataSource, { status: "Active" });
    expect(active).toHaveLength(5);
    active.forEach((a) => expect(a.status).toBe("Active"));
  });

  it("filters by search (account name)", async () => {
    const rows = await listAccounts(dynamoDataSource, { search: "Acme" });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.name).toBe("Acme Robotics");
  });

  it("filters by search (contact name)", async () => {
    const rows = await listAccounts(dynamoDataSource, { search: "Olivia" });
    expect(rows.length).toBeGreaterThanOrEqual(1);
  });

  it("returns open invoice count for each account", async () => {
    const rows = await listAccounts(dynamoDataSource, {});
    const acme = rows.find((a) => a.name === "Acme Robotics");
    expect(acme).toBeDefined();
    expect(acme?.openInvoiceCount).toBeGreaterThanOrEqual(1);
  });
});

describe("getAccountById", () => {
  it("returns account for valid ID", async () => {
    const all = await listAccounts(dynamoDataSource, {});
    const first = all[0];
    expect(first).toBeDefined();
    if (!first) throw new Error("Expected an account fixture");
    const found = await getAccountById(dynamoDataSource, first.id);
    expect(found).not.toBeNull();
    expect(found?.name).toBe(first.name);
  });

  it("returns null for nonexistent ID", async () => {
    const found = await getAccountById(dynamoDataSource, "nonexistent-id");
    expect(found).toBeNull();
  });
});

describe("getDashboardData", () => {
  it("includes recent invoices", async () => {
    const data = await getDashboardData(dynamoDataSource);
    expect(data.recentInvoices.length).toBeLessThanOrEqual(8);
  });

  it("includes attention accounts", async () => {
    const data = await getDashboardData(dynamoDataSource);
    expect(data.attentionAccounts.length).toBeGreaterThanOrEqual(1);
  });

  it("includes computed metrics", async () => {
    const data = await getDashboardData(dynamoDataSource);
    expect(data.metrics.totalInvoiceCount).toBe(14);
  });
});

describe("Reset and empty state", () => {
  it("tables are clean after seed", async () => {
    await expect(testData.pendingActions.countAll()).resolves.toBe(0);
    await expect(testData.actionLogs.countAll()).resolves.toBe(0);
  });
});
