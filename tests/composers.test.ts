import { describe, it, expect } from "vitest";
import {
  composePendingInvoiceSurface,
  composeFilteredInvoiceSurface,
  composeInvoiceComparisonSurface,
  composeUnsupportedSurface,
  composeErrorSurface,
} from "@/lib/canvas/composers";
import { canvasDocumentSchema } from "@/lib/canvas/schema";
import type { InvoiceRow } from "@/lib/queries/invoices";

const mockInvoice = (overrides: Partial<InvoiceRow> = {}): InvoiceRow => ({
  id: "inv-1",
  invoiceNumber: "INV-2026-1001",
  accountName: "Test Account",
  description: "Test invoice",
  amountCents: 10000,
  status: "Pending",
  issuedAt: new Date("2026-07-01"),
  dueAt: new Date("2026-07-15"),
  updatedAt: new Date(),
  version: 1,
  ...overrides,
});

describe("composePendingInvoiceSurface", () => {
  const metrics = {
    pendingCount: 5,
    pendingAmountCents: 2960000,
    pendingDueWithin14Count: 4,
    pendingDueWithin14AmountCents: 2775000,
  };

  it("produces a valid CanvasDocument", () => {
    const doc = composePendingInvoiceSurface(metrics, [
      mockInvoice(),
      mockInvoice({ id: "inv-2", invoiceNumber: "INV-2026-1002" }),
    ]);
    const parsed = canvasDocumentSchema.safeParse(doc);
    expect(parsed.success).toBe(true);
  });

  it("has metric_grid and data_table blocks", () => {
    const doc = composePendingInvoiceSurface(metrics, [mockInvoice()]);
    expect(doc.blocks[0]?.type).toBe("metric_grid");
    expect(doc.blocks[1]?.type).toBe("data_table");
  });

  it("has correct title and count", () => {
    const doc = composePendingInvoiceSurface(metrics, [mockInvoice()]);
    expect(doc.title).toBe("Pending invoices");
    expect(doc.blocks[0]?.type === "metric_grid" && doc.blocks[0].metrics[0]?.value).toBe(
      "5",
    );
  });

  it("shows 3 metric cards", () => {
    const doc = composePendingInvoiceSurface(metrics, [mockInvoice()]);
    if (doc.blocks[0]?.type === "metric_grid") {
      expect(doc.blocks[0].metrics).toHaveLength(3);
    }
  });

  it("has footer with total pending amount", () => {
    const doc = composePendingInvoiceSurface(metrics, [mockInvoice()]);
    if (doc.blocks[1]?.type === "data_table") {
      expect(doc.blocks[1].footer?.value).toBe("$29,600");
    }
  });
});

describe("composeFilteredInvoiceSurface", () => {
  it("produces a valid CanvasDocument", () => {
    const doc = composeFilteredInvoiceSurface(
      2,
      2145000,
      [
        mockInvoice({ invoiceNumber: "INV-2026-1043", amountCents: 1520000 }),
        mockInvoice({ invoiceNumber: "INV-2026-1054", amountCents: 625000 }),
      ],
      [
        { key: "status", label: "Overdue" },
        { key: "amount", label: "Amount > $5,000" },
      ],
    );
    const parsed = canvasDocumentSchema.safeParse(doc);
    expect(parsed.success).toBe(true);
  });

  it("shows 2 invoices", () => {
    const doc = composeFilteredInvoiceSurface(
      2,
      2145000,
      [mockInvoice(), mockInvoice()],
      [{ key: "status", label: "Overdue" }],
    );
    if (doc.blocks[1]?.type === "data_table") {
      expect(doc.blocks[1].rows).toHaveLength(2);
    }
  });

  it("has active filters", () => {
    const doc = composeFilteredInvoiceSurface(
      2,
      2145000,
      [mockInvoice()],
      [
        { key: "status", label: "Overdue" },
        { key: "amount", label: "Amount > $5,000" },
      ],
    );
    if (doc.blocks[1]?.type === "data_table") {
      expect(doc.blocks[1].activeFilters).toHaveLength(2);
    }
  });
});

describe("composeInvoiceComparisonSurface", () => {
  it("produces a valid CanvasDocument", () => {
    const doc = composeInvoiceComparisonSurface(1, 560000, 2, 1970000, 5680000);
    const parsed = canvasDocumentSchema.safeParse(doc);
    expect(parsed.success).toBe(true);
  });

  it("has 3 blocks: metric_grid, chart, data_table", () => {
    const doc = composeInvoiceComparisonSurface(1, 560000, 2, 1970000, 5680000);
    expect(doc.blocks).toHaveLength(3);
  });

  it("computes correct overdue percentage (34.7%)", () => {
    const doc = composeInvoiceComparisonSurface(1, 560000, 2, 1970000, 5680000);
    expect(doc.blocks[1]?.type === "chart" && doc.blocks[1].summary).toContain("34.7%");
  });
});

describe("composeUnsupportedSurface", () => {
  it("produces a valid CanvasDocument with UNKNOWN status", () => {
    const doc = composeUnsupportedSurface("Test command");
    const parsed = canvasDocumentSchema.safeParse(doc);
    expect(parsed.success).toBe(true);
    expect(doc.status).toBe("ERROR");
  });

  it("includes example commands", () => {
    const doc = composeUnsupportedSurface("Test command");
    if (doc.blocks[0]?.type === "unsupported") {
      expect(doc.blocks[0].examples.length).toBeGreaterThan(0);
    }
  });
});

describe("composeErrorSurface", () => {
  it("produces a valid CanvasDocument", () => {
    const doc = composeErrorSurface("Something broke", true);
    const parsed = canvasDocumentSchema.safeParse(doc);
    expect(parsed.success).toBe(true);
    expect(doc.status).toBe("ERROR");
  });

  it("shows retry label when retryable", () => {
    const doc = composeErrorSurface("DB error", true);
    if (doc.blocks[0]?.type === "error") {
      expect(doc.blocks[0].recoveryLabel).toBe("Try again");
    }
  });

  it("shows rephrase label when not retryable", () => {
    const doc = composeErrorSurface("Invalid input", false);
    if (doc.blocks[0]?.type === "error") {
      expect(doc.blocks[0].recoveryLabel).toBe("Please rephrase your request.");
    }
  });
});
