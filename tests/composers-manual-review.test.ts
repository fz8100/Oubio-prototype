import { describe, expect, it } from "vitest";
import { composeManualReview } from "@/lib/canvas/composers-undo";
import { canvasDocumentSchema } from "@/lib/canvas/schema";
import type { BlockedUndoData } from "@/lib/services/invoice-undo-blocked";

const sampleBlockedData: BlockedUndoData = {
  actionLogId: "test-log-123",
  entityType: "Invoice",
  entityLabel: "INV-2026-1047",
  actionTimestamp: "2026-07-18T12:00:00.000Z",
  expectedVersion: 2,
  currentVersion: 3,
  comparison: {
    beforeOubio: [
      { label: "Invoice #", value: "INV-2026-1047" },
      { label: "Status", value: "Pending" },
      { label: "Amount", value: "$10,800.00" },
      { label: "Due date", value: "2026-07-30" },
      { label: "Description", value: "Analytics platform integration" },
    ],
    afterOubio: [
      { label: "Invoice #", value: "INV-2026-1047" },
      { label: "Status", value: "Paid" },
      { label: "Amount", value: "$10,800.00" },
      { label: "Due date", value: "2026-07-30" },
      { label: "Description", value: "Analytics platform integration" },
    ],
    currentRecord: [
      { label: "Invoice #", value: "INV-2026-1047" },
      { label: "Status", value: "Paid" },
      { label: "Amount", value: "$11,250.00" },
      { label: "Due date", value: "2026-07-30" },
      { label: "Description", value: "Analytics platform integration" },
    ],
  },
  changedAfterAction: [
    {
      field: "Amount",
      oubioValue: "$10,800.00",
      currentValue: "$11,250.00",
    },
  ],
};

describe("composeManualReview", () => {
  it("produces a valid CanvasDocument with manual_review block", () => {
    const doc = composeManualReview(sampleBlockedData);
    const parsed = canvasDocumentSchema.safeParse(doc);
    expect(parsed.success).toBe(true);
  });

  it("sets document status to REVIEW_REQUIRED", () => {
    const doc = composeManualReview(sampleBlockedData);
    expect(doc.status).toBe("REVIEW_REQUIRED");
  });

  it("includes Undo requires manual review title", () => {
    const doc = composeManualReview(sampleBlockedData);
    expect(doc.title).toContain("manual review");
  });

  it("includes a single manual_review block", () => {
    const doc = composeManualReview(sampleBlockedData);
    expect(doc.blocks).toHaveLength(1);
    const firstBlock = doc.blocks[0];
    expect(firstBlock).toBeDefined();
    expect(firstBlock!.type).toBe("manual_review");
  });

  it("passes through comparison data unchanged", () => {
    const doc = composeManualReview(sampleBlockedData);
    const block = doc.blocks[0];
    if (!block || block.type !== "manual_review") throw new Error("wrong block type");

    expect(block.entityType).toBe("Invoice");
    expect(block.entityLabel).toBe("INV-2026-1047");
    expect(block.expectedVersion).toBe(2);
    expect(block.currentVersion).toBe(3);
    expect(block.comparison.beforeOubio).toHaveLength(5);
    expect(block.comparison.afterOubio).toHaveLength(5);
    expect(block.comparison.currentRecord).toHaveLength(5);
    expect(block.changedAfterAction).toHaveLength(1);
  });

  it("does not contain text about force undo", () => {
    const doc = composeManualReview(sampleBlockedData);
    const json = JSON.stringify(doc).toLowerCase();
    expect(json).not.toContain("force undo");
    expect(json).not.toContain("force_undo");
    // The spec explanation uses "overwrite" in a safety context; that is correct
  });

  it("handles empty changedAfterAction", () => {
    const emptyChanges = {
      ...sampleBlockedData,
      changedAfterAction: [],
    };
    const doc = composeManualReview(emptyChanges);
    const block = doc.blocks[0];
    if (!block || block.type !== "manual_review") throw new Error("wrong block type");
    expect(block.changedAfterAction).toHaveLength(0);
  });
});
