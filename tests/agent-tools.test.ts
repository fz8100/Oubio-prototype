import { describe, it, expect } from "vitest";
import { SessionDataSource } from "@/lib/data-source/session-source";
import { buildSessionState } from "@/lib/session/seed";
import { getAppNow } from "@/lib/dates";
import {
  executeReadTool,
} from "@/lib/agent/tools";

function createDs(): SessionDataSource {
  return new SessionDataSource(buildSessionState(getAppNow()));
}

describe("agent tools — query_invoices", () => {
  it("returns the highest pending invoice sorted by amount desc", async () => {
    const ds = createDs();
    const result = await executeReadTool(
      "query_invoices",
      { statuses: ["Pending"], sortBy: "amount", sortDir: "desc", limit: 1 },
      ds,
    );
    expect(result.compactInvoices).toBeDefined();
    expect(result.compactInvoices).toHaveLength(1);
    const row = result.compactInvoices![0]!;
    expect(row.invoiceNumber).toBe("INV-2026-1047");
    expect(row.amountCents).toBe(1080000);
    expect(row.status).toBe("Pending");
    expect(row.accountName).toBe("Nova Retail");
  });

  it("returns all pending invoices when no limit", async () => {
    const ds = createDs();
    const result = await executeReadTool(
      "query_invoices",
      { statuses: ["Pending"] },
      ds,
    );
    expect(result.compactInvoices).toHaveLength(5);
  });

  it("returns overdue invoices sorted by amount asc", async () => {
    const ds = createDs();
    const result = await executeReadTool(
      "query_invoices",
      { statuses: ["Overdue"], sortBy: "amount", sortDir: "asc" },
      ds,
    );
    expect(result.compactInvoices).toHaveLength(4);
    expect(result.compactInvoices![0]!.invoiceNumber).toBe("INV-2026-1048");
    expect(result.compactInvoices![0]!.amountCents).toBe(230000);
  });

  it("filters by account name", async () => {
    const ds = createDs();
    const result = await executeReadTool(
      "query_invoices",
      { accountNames: ["Acme Robotics"] },
      ds,
    );
    expect(result.compactInvoices).toHaveLength(2);
    const numbers = result.compactInvoices!.map((r) => r.invoiceNumber).sort();
    expect(numbers).toEqual(["INV-2026-1041", "INV-2026-1049"]);
  });

  it("filters by account name case-insensitively", async () => {
    const ds = createDs();
    const result = await executeReadTool(
      "query_invoices",
      { accountNames: ["acme robotics"] },
      ds,
    );
    expect(result.compactInvoices).toHaveLength(2);
  });

  it("filters by amount range", async () => {
    const ds = createDs();
    const result = await executeReadTool(
      "query_invoices",
      { minimumAmountCents: 1000000, maximumAmountCents: 2000000 },
      ds,
    );
    const allAboveMin = result.compactInvoices!.every(
      (r) => r.amountCents >= 1000000,
    );
    const allBelowMax = result.compactInvoices!.every(
      (r) => r.amountCents <= 2000000,
    );
    expect(allAboveMin).toBe(true);
    expect(allBelowMax).toBe(true);
  });

  it("minimumAmountCents is inclusive — includes invoice at exact boundary", async () => {
    const ds = createDs();
    // INV-2026-1047 has 1,080,000 cents
    const result = await executeReadTool(
      "query_invoices",
      { minimumAmountCents: 1080000, statuses: ["Pending"] },
      ds,
    );
    const has1047 = result.compactInvoices!.some(
      (r) => r.invoiceNumber === "INV-2026-1047",
    );
    expect(has1047).toBe(true);
  });

  it("maximumAmountCents is inclusive — includes invoice at exact boundary", async () => {
    const ds = createDs();
    // INV-2026-1048 has 230,000 cents
    const result = await executeReadTool(
      "query_invoices",
      { maximumAmountCents: 230000, statuses: ["Overdue"] },
      ds,
    );
    const has1048 = result.compactInvoices!.some(
      (r) => r.invoiceNumber === "INV-2026-1048",
    );
    expect(has1048).toBe(true);
  });

  it("filters by due date range", async () => {
    const ds = createDs();
    const result = await executeReadTool(
      "query_invoices",
      { dueFrom: "2026-07-01", dueTo: "2026-07-31" },
      ds,
    );
    const numbers = result.compactInvoices!.map((r) => r.invoiceNumber).sort();
    expect(numbers).toEqual([
      "INV-2026-1042",
      "INV-2026-1043",
      "INV-2026-1044",
      "INV-2026-1046",
      "INV-2026-1047",
      "INV-2026-1048",
      "INV-2026-1049",
      "INV-2026-1051",
      "INV-2026-1053",
      "INV-2026-1054",
    ]);
  });

  it("returns empty array for unknown status", async () => {
    const ds = createDs();
    const result = await executeReadTool(
      "query_invoices",
      { statuses: ["Nonexistent"] },
      ds,
    );
    expect(result.compactInvoices).toHaveLength(0);
  });
});

describe("agent tools — aggregate_invoices", () => {
  it("computes sum for Pending+Overdue", async () => {
    const ds = createDs();
    const result = await executeReadTool(
      "aggregate_invoices",
      { metric: "sum", filter: { statuses: ["Pending", "Overdue"] } },
      ds,
    );
    expect(result.aggregate).toBeDefined();
    expect(result.aggregate!.value).toBe(5785000);
  });

  it("computes count grouped by status", async () => {
    const ds = createDs();
    const result = await executeReadTool(
      "aggregate_invoices",
      { groupBy: "status", metric: "count" },
      ds,
    );
    expect(result.aggregate).toBeDefined();
    const groups = result.aggregate!.groups!;
    const byStatus = Object.fromEntries(groups.map((g) => [g.key, g.value]));
    expect(byStatus["Pending"]).toBe(5);
    expect(byStatus["Overdue"]).toBe(4);
    expect(byStatus["Paid"]).toBe(4);
    expect(byStatus["Draft"]).toBe(1);
  });

  it("computes sum grouped by account", async () => {
    const ds = createDs();
    const result = await executeReadTool(
      "aggregate_invoices",
      { groupBy: "account", metric: "sum" },
      ds,
    );
    expect(result.aggregate).toBeDefined();
    const groups = result.aggregate!.groups!;
    const byAccount = Object.fromEntries(groups.map((g) => [g.key, g.value]));
    expect(byAccount["Harbor Health Systems"]).toBe(1795000);
    expect(byAccount["Nova Retail"]).toBe(1705000);
  });

  it("computes max amount", async () => {
    const ds = createDs();
    const result = await executeReadTool(
      "aggregate_invoices",
      { metric: "max", field: "amountCents" },
      ds,
    );
    expect(result.aggregate!.value).toBe(1520000);
  });

  it("computes min amount", async () => {
    const ds = createDs();
    const result = await executeReadTool(
      "aggregate_invoices",
      { metric: "min", field: "amountCents" },
      ds,
    );
    expect(result.aggregate!.value).toBe(185000);
  });

  it("computes avg amount", async () => {
    const ds = createDs();
    const result = await executeReadTool(
      "aggregate_invoices",
      { metric: "avg", field: "amountCents" },
      ds,
    );
    expect(result.aggregate!.value).toBe(607500);
  });
});

describe("agent tools — query_accounts", () => {
  it("returns top account by open amount", async () => {
    const ds = createDs();
    const result = await executeReadTool(
      "query_accounts",
      { sortBy: "openAmount", sortDir: "desc", limit: 1 },
      ds,
    );
    expect(result.compactAccounts).toHaveLength(1);
    const row = result.compactAccounts![0]!;
    expect(row.name).toBe("Harbor Health Systems");
    expect(row.openInvoiceAmountCents).toBe(1795000);
  });

  it("returns all accounts sorted by name ascending (default)", async () => {
    const ds = createDs();
    const result = await executeReadTool("query_accounts", {}, ds);
    expect(result.compactAccounts).toHaveLength(8);
    expect(result.compactAccounts![0]!.name).toBe("Acme Robotics");
    expect(result.compactAccounts![7]!.name).toBe("Summit Freight");
  });
});

describe("agent tools — get_invoice", () => {
  it("returns full details for existing invoice", async () => {
    const ds = createDs();
    const result = await executeReadTool(
      "get_invoice",
      { invoiceNumber: "INV-2026-1043" },
      ds,
    );
    expect(result.singleInvoice).toBeDefined();
    expect(result.singleInvoice!.invoiceNumber).toBe("INV-2026-1043");
    expect(result.singleInvoice!.accountName).toBe("Harbor Health Systems");
    expect(result.singleInvoice!.amountCents).toBe(1520000);
    expect(result.singleInvoice!.status).toBe("Overdue");
  });

  it("returns null for non-existent invoice", async () => {
    const ds = createDs();
    const result = await executeReadTool(
      "get_invoice",
      { invoiceNumber: "INV-2026-9999" },
      ds,
    );
    expect(result.singleInvoice).toBeNull();
  });
});

describe("agent tools — get_account", () => {
  it("returns full details for existing account", async () => {
    const ds = createDs();
    const result = await executeReadTool(
      "get_account",
      { name: "Nova Retail" },
      ds,
    );
    expect(result.singleAccount).toBeDefined();
    expect(result.singleAccount!.name).toBe("Nova Retail");
    expect(result.singleAccount!.status).toBe("Active");
    expect(result.singleAccount!.plan).toBe("Scale");
    expect(result.singleAccount!.mrrCents).toBe(1080000);
  });

  it("returns null for non-existent account", async () => {
    const ds = createDs();
    const result = await executeReadTool(
      "get_account",
      { name: "Nonexistent Corp" },
      ds,
    );
    expect(result.singleAccount).toBeNull();
  });
});

describe("agent tools — get_dashboard_metrics", () => {
  it("returns correct pending and overdue counts", async () => {
    const ds = createDs();
    const result = await executeReadTool("get_dashboard_metrics", {}, ds);
    expect(result.dashboardMetrics).toBeDefined();
    const m = result.dashboardMetrics!;
    expect(m.pendingCount).toBe(5);
    expect(m.overdueCount).toBe(4);
    expect(m.paidCount).toBe(4);
    expect(m.draftCount).toBe(1);
    expect(m.outstandingCount).toBe(9);
    expect(m.outstandingAmountCents).toBe(5785000);
    expect(m.totalInvoiceCount).toBe(14);
  });

  it("returns correct active/at-risk account counts", async () => {
    const ds = createDs();
    const result = await executeReadTool("get_dashboard_metrics", {}, ds);
    const m = result.dashboardMetrics!;
    expect(m.activeAccounts).toBe(5);
    expect(m.atRiskAccounts).toBe(1);
  });
});

describe("agent tools — sort variants", () => {
  it("sorts query_invoices by dueAt asc", async () => {
    const ds = createDs();
    const result = await executeReadTool(
      "query_invoices",
      { sortBy: "dueAt", sortDir: "asc" },
      ds,
    );
    const rows = result.compactInvoices!;
    const dates = rows.map((r) => r.dueAt);
    const sorted = [...dates].sort();
    expect(dates).toEqual(sorted);
  });

  it("sorts query_invoices by issuedAt desc", async () => {
    const ds = createDs();
    const result = await executeReadTool(
      "query_invoices",
      { sortBy: "issuedAt", sortDir: "desc" },
      ds,
    );
    const rows = result.compactInvoices!;
    const dates = rows.map((r) => r.issuedAt);
    const sorted = [...dates].sort().reverse();
    expect(dates).toEqual(sorted);
  });

  it("sorts query_accounts by mrr desc", async () => {
    const ds = createDs();
    const result = await executeReadTool(
      "query_accounts",
      { sortBy: "mrr", sortDir: "desc" },
      ds,
    );
    const rows = result.compactAccounts!;
    const amounts = rows.map((r) => r.mrrCents);
    const sorted = [...amounts].sort((a, b) => b - a);
    expect(amounts).toEqual(sorted);
  });
});

describe("agent tools — issued date filters", () => {
  it("filters query_invoices by issuedFrom and issuedTo", async () => {
    const ds = createDs();
    const result = await executeReadTool(
      "query_invoices",
      { issuedFrom: "2026-07-01", issuedTo: "2026-07-31" },
      ds,
    );
    const rows = result.compactInvoices!;
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      const issued = row.issuedAt;
      expect(issued >= "2026-07-01").toBe(true);
      expect(issued <= "2026-07-31").toBe(true);
    }
  });

  it("filters query_invoices by issuedFrom only", async () => {
    const ds = createDs();
    const result = await executeReadTool(
      "query_invoices",
      { issuedFrom: "2026-08-01" },
      ds,
    );
    const rows = result.compactInvoices!;
    expect(rows).toHaveLength(0);
  });

  it("filters aggregate_invoices with issued date range", async () => {
    const ds = createDs();
    const result = await executeReadTool(
      "aggregate_invoices",
      {
        metric: "count",
        filter: { issuedFrom: "2026-07-01", issuedTo: "2026-07-31" },
      },
      ds,
    );
    expect(result.aggregate!.value).toBe(9);
  });
});
