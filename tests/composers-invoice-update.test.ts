import { describe, expect, it } from "vitest";
import { canvasDocumentSchema } from "@/lib/canvas/schema";
import {
  composeInvoiceUpdateReceiptSurface,
  type InvoiceUpdateReceiptData,
} from "@/lib/canvas/composers-invoice-update";

const baseData: InvoiceUpdateReceiptData = {
  invoice: {
    id: "invoice-1",
    invoiceNumber: "INV-2026-1047",
    accountId: "account-1",
    accountName: "Northstar Labs",
    status: "Paid",
    amountCents: 1080000,
    issuedAt: "2026-07-01",
    dueAt: "2026-07-22",
    description: "July platform subscription",
    version: 2,
  },
  before: {
    status: "Pending" as const,
    amountCents: 1080000,
    dueAt: "2026-07-22",
    description: "July platform subscription",
    version: 1,
  },
  actionLogId: "log-1",
  command: "Mark invoice INV-2026-1047 as paid.",
  issuedAtDisplay: "Jul 1, 2026",
  dueAtDisplay: "Jul 22, 2026",
  executedAt: "2026-07-18T12:00:00.000Z",
};

describe("composeInvoiceUpdateReceiptSurface", () => {
  it("produces a SUCCESS canvas with the new pending→paid diff", () => {
    const doc = composeInvoiceUpdateReceiptSurface(baseData);
    const parsed = canvasDocumentSchema.safeParse(doc);
    expect(parsed.success).toBe(true);
    expect(doc.status).toBe("SUCCESS");
    const receipt = doc.blocks.find((block) => block.type === "change_receipt");
    expect(receipt?.type).toBe("change_receipt");
    if (receipt?.type !== "change_receipt") return;
    expect(receipt.operation).toBe("UPDATE");
    expect(receipt.entityLabel).toBe("INV-2026-1047");
    expect(receipt.entityId).toBe("invoice-1");
    expect(receipt.undoAvailable).toBe(true);
    expect(receipt.fields.some((f) => f.before === "Pending" && f.after === "Paid")).toBe(
      true,
    );
    expect(receipt.metadata.length).toBeGreaterThan(0);
  });

  it("disables undo for no-change updates", () => {
    const doc = composeInvoiceUpdateReceiptSurface({
      ...baseData,
      invoice: { ...baseData.invoice, status: "Pending", version: 1 },
      before: {
        ...baseData.before,
        status: "Pending",
        version: 1,
      },
      noChange: true,
    });
    const receipt = doc.blocks.find((block) => block.type === "change_receipt");
    expect(receipt?.type).toBe("change_receipt");
    if (receipt?.type !== "change_receipt") return;
    expect(receipt.undoAvailable).toBe(false);
  });
});
