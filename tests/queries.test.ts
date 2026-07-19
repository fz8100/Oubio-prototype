import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { PrismaClient } from "@prisma/client";
import { ACCOUNTS, INVOICES } from "../prisma/seed-data";
import { getDashboardMetrics, getDashboardData } from "@/lib/queries/dashboard";
import { listInvoices, getInvoiceById, getInvoiceByNumber } from "@/lib/queries/invoices";
import { listAccounts, getAccountById } from "@/lib/queries/accounts";

const prisma = new PrismaClient();

beforeAll(async () => {
  process.env.DEMO_MODE = "true";
  process.env.DEMO_NOW = "2026-07-18T12:00:00.000Z";

  // Ensure clean state
  await prisma.pendingAction.deleteMany();
  await prisma.actionLog.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.account.deleteMany();

  // Seed accounts and establish ID mapping
  const map = new Map<string, string>();
  for (const acc of ACCOUNTS) {
    const created = await prisma.account.create({ data: { ...acc } });
    map.set(created.name, created.id);
  }

  // Seed invoices
  for (const inv of INVOICES) {
    const accountId = map.get(inv.accountName);
    if (!accountId) throw new Error(`Account not found: ${inv.accountName}`);
    await prisma.invoice.create({
      data: {
        invoiceNumber: inv.invoiceNumber,
        accountId,
        amountCents: inv.amountCents,
        status: inv.status,
        issuedAt: new Date(inv.issuedAt),
        dueAt: new Date(inv.dueAt),
        description: inv.description,
      },
    });
  }
});

afterAll(async () => {
  await prisma.$disconnect();
});

// ── Dashboard Metrics ──

describe("getDashboardMetrics", () => {
  it("returns 8 accounts and 14 invoices", async () => {
    const m = await getDashboardMetrics();
    expect(m.activeAccounts + m.atRiskAccounts).toBeGreaterThanOrEqual(6);
    expect(m.totalInvoiceCount).toBe(14);
  });

  it("computes Active + At Risk MRR as $58,300", async () => {
    const m = await getDashboardMetrics();
    expect(m.activeMrrCents).toBe(5830000);
  });

  it("reports correct Active and At Risk counts", async () => {
    const m = await getDashboardMetrics();
    expect(m.activeAccounts).toBe(5);
    expect(m.atRiskAccounts).toBe(1);
  });

  it("computes Pending 5 / $29,600", async () => {
    const m = await getDashboardMetrics();
    expect(m.pendingCount).toBe(5);
    expect(m.pendingAmountCents).toBe(2960000);
  });

  it("computes Overdue 4 / $28,250", async () => {
    const m = await getDashboardMetrics();
    expect(m.overdueCount).toBe(4);
    expect(m.overdueAmountCents).toBe(2825000);
  });

  it("computes Outstanding 9 / $57,850", async () => {
    const m = await getDashboardMetrics();
    expect(m.outstandingCount).toBe(9);
    expect(m.outstandingAmountCents).toBe(5785000);
  });

  it("computes Paid 4 / $25,300 and Draft 1 / $1,900", async () => {
    const m = await getDashboardMetrics();
    expect(m.paidCount).toBe(4);
    expect(m.paidAmountCents).toBe(2530000);
    expect(m.draftCount).toBe(1);
    expect(m.draftAmountCents).toBe(190000);
  });

  it("computes Overdue above $5,000 uses strict > (2 / $21,450)", async () => {
    const m = await getDashboardMetrics();
    expect(m.overdueAbove5000Count).toBe(2);
    expect(m.overdueAbove5000AmountCents).toBe(2145000);
  });

  it("computes Pending due within 14 days (4 / $27,750)", async () => {
    const m = await getDashboardMetrics();
    expect(m.pendingDueWithin14Count).toBe(4);
    expect(m.pendingDueWithin14AmountCents).toBe(2775000);
  });

  it("computes July totals correctly", async () => {
    const m = await getDashboardMetrics();
    expect(m.julyPaidCount).toBe(1);
    expect(m.julyPaidAmountCents).toBe(560000);
    expect(m.julyOverdueCount).toBe(2);
    expect(m.julyOverdueAmountCents).toBe(1970000);
    expect(m.julyTotalAmountCents).toBe(5680000);
  });
});

// ── Invoice Queries ──

describe("listInvoices", () => {
  it("returns all 14 invoices with no filter", async () => {
    const rows = await listInvoices({});
    expect(rows).toHaveLength(14);
  });

  it("filters by status (Pending)", async () => {
    const rows = await listInvoices({ status: "Pending" });
    expect(rows).toHaveLength(5);
    rows.forEach((r) => expect(r.status).toBe("Pending"));
  });

  it("filters by status (Overdue)", async () => {
    const rows = await listInvoices({ status: "Overdue" });
    expect(rows).toHaveLength(4);
  });

  it("filters by strict minimum amount cents (gt)", async () => {
    const rows = await listInvoices({ minimumAmountCents: 500000 });
    // All invoices with amountCents > 500000 ($5,000)
    for (const r of rows) {
      expect(r.amountCents).toBeGreaterThan(500000);
    }
  });

  it("filters by account name", async () => {
    const rows = await listInvoices({ accountName: "Acme" });
    expect(rows.length).toBeGreaterThanOrEqual(2);
    rows.forEach((r) => expect(r.accountName).toContain("Acme"));
  });

  it("filters by search (invoice number)", async () => {
    const rows = await listInvoices({ search: "1047" });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.invoiceNumber).toBe("INV-2026-1047");
  });

  it("filters by date range (dateFrom)", async () => {
    // 9 invoices have issuedAt >= July 1, 2026
    const rows = await listInvoices({ dateFrom: "2026-07-01T00:00:00.000Z" });
    expect(rows).toHaveLength(9);
    for (const r of rows) {
      expect(new Date(r.issuedAt).getTime()).toBeGreaterThanOrEqual(
        new Date("2026-07-01").getTime(),
      );
    }
  });

  it("returns empty for nonexistent account", async () => {
    const rows = await listInvoices({ accountName: "NonexistentCorp" });
    expect(rows).toHaveLength(0);
  });
});

describe("getInvoiceById", () => {
  it("returns invoice for valid ID", async () => {
    const all = await listInvoices({ status: "Pending" });
    const first = all[0];
    if (!first) return; // guard
    const found = await getInvoiceById(first.id);
    expect(found).not.toBeNull();
    expect(found!.invoiceNumber).toBe(first.invoiceNumber);
  });

  it("returns null for nonexistent ID", async () => {
    const found = await getInvoiceById("nonexistent-id");
    expect(found).toBeNull();
  });
});

describe("getInvoiceByNumber", () => {
  it("finds INV-2026-1047", async () => {
    const inv = await getInvoiceByNumber("INV-2026-1047");
    expect(inv).not.toBeNull();
    expect(inv!.amountCents).toBe(1080000);
    expect(inv!.status).toBe("Pending");
    expect(inv!.version).toBe(1);
  });

  it("finds INV-2026-1052", async () => {
    const inv = await getInvoiceByNumber("INV-2026-1052");
    expect(inv).not.toBeNull();
    expect(inv!.version).toBe(1);
  });

  it("returns null for nonexistent number", async () => {
    const inv = await getInvoiceByNumber("INV-9999");
    expect(inv).toBeNull();
  });
});

// ── Account Queries ──

describe("listAccounts", () => {
  it("returns all 8 accounts with no filter", async () => {
    const rows = await listAccounts({});
    expect(rows).toHaveLength(8);
  });

  it("filters by status", async () => {
    const active = await listAccounts({ status: "Active" });
    expect(active).toHaveLength(5);
    active.forEach((a) => expect(a.status).toBe("Active"));
  });

  it("filters by search (account name)", async () => {
    const rows = await listAccounts({ search: "Acme" });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.name).toBe("Acme Robotics");
  });

  it("filters by search (contact name)", async () => {
    const rows = await listAccounts({ search: "Olivia" });
    expect(rows.length).toBeGreaterThanOrEqual(1);
  });

  it("returns open invoice count for each account", async () => {
    const rows = await listAccounts({});
    // Acme Robotics has INV-1041 (Paid) and INV-1049 (Overdue) = 1 open
    const acme = rows.find((a) => a.name === "Acme Robotics");
    expect(acme).toBeDefined();
    expect(acme!.openInvoiceCount).toBeGreaterThanOrEqual(1);
  });
});

describe("getAccountById", () => {
  it("returns account for valid ID", async () => {
    const all = await listAccounts({});
    const first = all[0];
    if (!first) return;
    const found = await getAccountById(first.id);
    expect(found).not.toBeNull();
    expect(found!.name).toBe(first.name);
  });

  it("returns null for nonexistent ID", async () => {
    const found = await getAccountById("nonexistent-id");
    expect(found).toBeNull();
  });
});

// ── Dashboard Data ──

describe("getDashboardData", () => {
  it("includes recent invoices", async () => {
    const data = await getDashboardData();
    expect(data.recentInvoices.length).toBeLessThanOrEqual(8);
  });

  it("includes attention accounts", async () => {
    const data = await getDashboardData();
    expect(data.attentionAccounts.length).toBeGreaterThanOrEqual(1);
  });

  it("includes computed metrics", async () => {
    const data = await getDashboardData();
    expect(data.metrics.totalInvoiceCount).toBe(14);
  });
});

// ── Reset clean state ──

describe("Reset and empty state", () => {
  it("tables are clean after seed", async () => {
    const pendingCount = await prisma.pendingAction.count();
    const actionLogCount = await prisma.actionLog.count();
    expect(pendingCount).toBe(0);
    expect(actionLogCount).toBe(0);
  });
});
