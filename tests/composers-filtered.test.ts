import { describe, expect, it } from "vitest";
import { composeFilteredInvoiceSurface } from "@/lib/canvas/composers";
import type { InvoiceRow } from "@/lib/queries/invoices";
import { canvasDocumentSchema } from "@/lib/canvas/schema";

function invoice(overrides: Partial<InvoiceRow> = {}): InvoiceRow {
  return {
    id: "inv-1",
    invoiceNumber: "INV-2026-1043",
    accountId: "acc-1",
    accountName: "Harbor Health Systems",
    amountCents: 1_520_000,
    status: "Overdue",
    issuedAt: new Date("2026-07-01T00:00:00.000Z"),
    dueAt: new Date("2026-07-05T00:00:00.000Z"),
    description: "",
    version: 1,
    createdAt: new Date("2026-07-01T00:00:00.000Z"),
    updatedAt: new Date("2026-07-01T00:00:00.000Z"),
    ...overrides,
  };
}

describe("composeFilteredInvoiceSurface title", () => {
  it("no filters → title 'All invoices'", () => {
    const doc = composeFilteredInvoiceSurface([invoice()], []);
    expect(doc.title).toBe("All invoices");
    canvasDocumentSchema.parse(doc);
  });

  it("status-only filter → title reflects the status", () => {
    const doc = composeFilteredInvoiceSurface(
      [invoice({ status: "Paid" })],
      [{ key: "status", label: "Paid" }],
    );
    expect(doc.title).toBe("Paid invoices");
    canvasDocumentSchema.parse(doc);
  });

  it("amount-only filter → title contains 'above $5,000' and not 'Overdue'", () => {
    const doc = composeFilteredInvoiceSurface(
      [invoice()],
      [{ key: "amount", label: "Amount > $5,000" }],
    );
    expect(doc.title).toContain("above $5,000");
    expect(doc.title).not.toMatch(/overdue/i);
    canvasDocumentSchema.parse(doc);
  });

  it("status + amount → 'Overdue invoices above $...'", () => {
    const doc = composeFilteredInvoiceSurface(
      [invoice()],
      [
        { key: "status", label: "Overdue" },
        { key: "amount", label: "Amount > $5,000" },
      ],
    );
    expect(doc.title).toBe("Overdue invoices above $5,000");
    canvasDocumentSchema.parse(doc);
  });

  it("account-only filter → title contains 'for Acme Robotics'", () => {
    const doc = composeFilteredInvoiceSurface(
      [invoice({ accountName: "Acme Robotics" })],
      [{ key: "account", label: "Acme Robotics" }],
    );
    expect(doc.title).toContain("for Acme Robotics");
    canvasDocumentSchema.parse(doc);
  });

  it("status + account → title includes both status and account", () => {
    const doc = composeFilteredInvoiceSurface(
      [invoice({ status: "Paid", accountName: "Acme Robotics" })],
      [
        { key: "status", label: "Paid" },
        { key: "account", label: "Acme Robotics" },
      ],
    );
    expect(doc.title).toBe("Paid invoices for Acme Robotics");
    canvasDocumentSchema.parse(doc);
  });

  it("amount + account → title includes both amount and account", () => {
    const doc = composeFilteredInvoiceSurface(
      [invoice()],
      [
        { key: "amount", label: "Amount > $10,000" },
        { key: "account", label: "Harbor Health Systems" },
      ],
    );
    expect(doc.title).toContain("above $10,000");
    expect(doc.title).toContain("for Harbor Health Systems");
    canvasDocumentSchema.parse(doc);
  });

  it("subtitle, blocks, rows, and totals remain valid", () => {
    const invoices = [
      invoice({ amountCents: 1_000_000, invoiceNumber: "INV-2026-1001", status: "Paid" }),
      invoice({ amountCents: 2_000_000, invoiceNumber: "INV-2026-1002", status: "Paid" }),
    ];
    const doc = composeFilteredInvoiceSurface(invoices, [
      { key: "status", label: "Paid" },
    ]);
    expect(doc.subtitle).toContain("2");
    expect(doc.subtitle).toContain("$30,000");
    const table = doc.blocks.find((b) => b.type === "data_table");
    expect(table?.type === "data_table" && table.rows).toHaveLength(2);
    canvasDocumentSchema.parse(doc);
  });
});
