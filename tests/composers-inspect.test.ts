import { describe, expect, it } from "vitest";
import { composeInvoiceDetailSurface, composeAccountSummarySurface } from "@/lib/canvas/composers-inspect";
import { canvasDocumentSchema } from "@/lib/canvas/schema";
import type { InvoiceRow } from "@/lib/queries/invoices";
import type { AccountRow } from "@/lib/queries/accounts";

function expectValidCanvas(doc: unknown) {
  const result = canvasDocumentSchema.safeParse(doc);
  if (!result.success) {
    throw new Error(
      `Invalid canvas document: ${JSON.stringify(result.error.issues, null, 2)}`,
    );
  }
  return result.data;
}

const mockInvoice: InvoiceRow = {
  id: "inv-001",
  invoiceNumber: "INV-2026-1047",
  accountId: "acc-001",
  accountName: "Acme Robotics",
  amountCents: 560000,
  status: "Pending",
  issuedAt: new Date("2026-07-01T00:00:00Z"),
  dueAt: new Date("2026-07-25T00:00:00Z"),
  description: "Q2 maintenance contract",
  version: 1,
  createdAt: new Date("2026-07-01T00:00:00Z"),
  updatedAt: new Date("2026-07-01T00:00:00Z"),
};

const mockAccount: AccountRow = {
  id: "acc-001",
  name: "Acme Robotics",
  industry: "Manufacturing",
  ownerName: "Sarah Chen",
  status: "Active",
  plan: "Enterprise",
  mrrCents: 2500000,
  contactName: "John Doe",
  contactEmail: "john@acmerobotics.com",
  version: 1,
  openInvoiceCount: 3,
  openInvoiceAmountCents: 1200000,
  updatedAt: new Date("2026-07-01T00:00:00Z"),
};

const mockPaidInvoice: InvoiceRow = {
  ...mockInvoice,
  invoiceNumber: "INV-2026-1048",
  status: "Paid",
  amountCents: 300000,
};

const mockOverdueInvoice: InvoiceRow = {
  ...mockInvoice,
  invoiceNumber: "INV-2026-1049",
  status: "Overdue",
  amountCents: 800000,
};

const mockDraftInvoice: InvoiceRow = {
  ...mockInvoice,
  invoiceNumber: "INV-2026-1050",
  status: "Draft",
  amountCents: 100000,
};

describe("composeInvoiceDetailSurface", () => {
  it("produces a valid canvas document", () => {
    const doc = expectValidCanvas(composeInvoiceDetailSurface(mockInvoice));
    expect(doc.status).toBe("READY");
  });

  it("renders metric_grid with amount, status, version", () => {
    const doc = expectValidCanvas(composeInvoiceDetailSurface(mockInvoice));
    const grid = doc.blocks.find((b) => b.type === "metric_grid");
    expect(grid).toBeDefined();
    if (grid?.type === "metric_grid") {
      expect(grid.metrics).toHaveLength(3);
      const labels = grid.metrics.map((m) => m.label);
      expect(labels).toContain("Amount");
    }
  });

  it("renders data_table with invoice fields", () => {
    const doc = expectValidCanvas(composeInvoiceDetailSurface(mockInvoice));
    const table = doc.blocks.find((b) => b.type === "data_table");
    expect(table).toBeDefined();
    if (table?.type === "data_table") {
      expect(table.rows).toHaveLength(5);
      const rowKeys = table.rows.map(
        (r) => (r as Record<string, unknown>)["field"],
      );
      expect(rowKeys).toContain("Invoice #");
      expect(rowKeys).toContain("Account");
    }
  });

  it("includes invoice number in title", () => {
    const doc = expectValidCanvas(composeInvoiceDetailSurface(mockInvoice));
    expect(doc.title).toContain("INV-2026-1047");
  });

  it("includes account name in subtitle", () => {
    const doc = expectValidCanvas(composeInvoiceDetailSurface(mockInvoice));
    expect(doc.subtitle).toContain("Acme Robotics");
  });

  it("shows positive semantic for Paid status", () => {
    const doc = expectValidCanvas(
      composeInvoiceDetailSurface(mockPaidInvoice),
    );
    const grid = doc.blocks.find((b) => b.type === "metric_grid");
    if (grid?.type === "metric_grid") {
      const statusMetric = grid.metrics.find((m) => m.label === "Status");
      expect(statusMetric?.semantic).toBe("positive");
    }
  });

  it("shows danger semantic for Overdue status", () => {
    const doc = expectValidCanvas(
      composeInvoiceDetailSurface(mockOverdueInvoice),
    );
    const grid = doc.blocks.find((b) => b.type === "metric_grid");
    if (grid?.type === "metric_grid") {
      const statusMetric = grid.metrics.find((m) => m.label === "Status");
      expect(statusMetric?.semantic).toBe("danger");
    }
  });

  it("shows info semantic for Draft status", () => {
    const doc = expectValidCanvas(
      composeInvoiceDetailSurface(mockDraftInvoice),
    );
    const grid = doc.blocks.find((b) => b.type === "metric_grid");
    if (grid?.type === "metric_grid") {
      const statusMetric = grid.metrics.find((m) => m.label === "Status");
      expect(statusMetric?.semantic).toBe("info");
    }
  });
});

describe("composeAccountSummarySurface", () => {
  it("produces a valid canvas document", () => {
    const doc = expectValidCanvas(
      composeAccountSummarySurface(mockAccount, [
        mockInvoice,
        mockOverdueInvoice,
      ]),
    );
    expect(doc.status).toBe("READY");
  });

  it("renders metric_grid with MRR, pending, overdue", () => {
    const doc = expectValidCanvas(
      composeAccountSummarySurface(mockAccount, [
        mockInvoice,
        mockOverdueInvoice,
      ]),
    );
    const grid = doc.blocks.find((b) => b.type === "metric_grid");
    expect(grid).toBeDefined();
    if (grid?.type === "metric_grid") {
      expect(grid.metrics).toHaveLength(3);
      const labels = grid.metrics.map((m) => m.label);
      expect(labels).toContain("MRR");
      expect(labels).toContain("Pending invoices");
      expect(labels).toContain("Overdue invoices");
    }
  });

  it("shows account name as title", () => {
    const doc = expectValidCanvas(
      composeAccountSummarySurface(mockAccount, []),
    );
    expect(doc.title).toBe("Acme Robotics");
  });

  it("shows owner, plan, status in subtitle", () => {
    const doc = expectValidCanvas(
      composeAccountSummarySurface(mockAccount, []),
    );
    expect(doc.subtitle).toContain("Sarah Chen");
    expect(doc.subtitle).toContain("Enterprise");
    expect(doc.subtitle).toContain("Active");
  });

  it("renders related invoices table", () => {
    const invoices = [mockInvoice, mockOverdueInvoice, mockPaidInvoice];
    const doc = expectValidCanvas(
      composeAccountSummarySurface(mockAccount, invoices),
    );
    const table = doc.blocks.find((b) => b.type === "data_table");
    expect(table).toBeDefined();
    if (table?.type === "data_table") {
      expect(table.rows).toHaveLength(3);
    }
  });

  it("shows total outstanding footer when there are invoices", () => {
    const invoices = [mockInvoice, mockPaidInvoice];
    const doc = expectValidCanvas(
      composeAccountSummarySurface(mockAccount, invoices),
    );
    const table = doc.blocks.find((b) => b.type === "data_table");
    if (table?.type === "data_table") {
      expect(table.footer).toBeDefined();
      expect(table.footer?.label).toContain("Total outstanding");
    }
  });

  it("does NOT show footer when there are no invoices", () => {
    const doc = expectValidCanvas(
      composeAccountSummarySurface(mockAccount, []),
    );
    const table = doc.blocks.find((b) => b.type === "data_table");
    if (table?.type === "data_table") {
      expect(table.footer).toBeUndefined();
    }
  });

  it("correctly counts pending and overdue separately", () => {
    const invoices = [mockInvoice, mockOverdueInvoice, mockPaidInvoice];
    const doc = expectValidCanvas(
      composeAccountSummarySurface(mockAccount, invoices),
    );
    const grid = doc.blocks.find((b) => b.type === "metric_grid");
    if (grid?.type === "metric_grid") {
      const pendingMetric = grid.metrics.find(
        (m) => m.label === "Pending invoices",
      );
      const overdueMetric = grid.metrics.find(
        (m) => m.label === "Overdue invoices",
      );
      // 1 Pending (mockInvoice), 1 Overdue (mockOverdueInvoice)
      expect(pendingMetric?.value).toContain("1 /");
      expect(overdueMetric?.value).toContain("1 /");
    }
  });

  it("shows positive semantic when no overdue invoices", () => {
    const doc = expectValidCanvas(
      composeAccountSummarySurface(mockAccount, [mockPaidInvoice]),
    );
    const grid = doc.blocks.find((b) => b.type === "metric_grid");
    if (grid?.type === "metric_grid") {
      const overdueMetric = grid.metrics.find(
        (m) => m.label === "Overdue invoices",
      );
      expect(overdueMetric?.semantic).toBe("positive");
    }
  });
});
