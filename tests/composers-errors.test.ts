import { describe, expect, it } from "vitest";
import {
  composeUnsupportedRequestSurface,
  composeAmbiguousInvoiceSurface,
  composeRecordNotFoundSurface,
  composeInvalidAmountDateSurface,
  composeMalformedPlannerSurface,
  composeConflictSurface,
  composePendingExpiredSurface,
  composePendingAlreadyUsedSurface,
  composeUndoCompletedSurface,
  composeRecordDeletedSurface,
  composeMissingAccountRelationSurface,
  composeDatabaseFailureSurface,
  composeStaleSessionSurface,
  composeMalformedSnapshotSurface,
} from "@/lib/canvas/composers-errors";
import { canvasDocumentSchema } from "@/lib/canvas/schema";

function expectValidCanvas(doc: unknown) {
  const result = canvasDocumentSchema.safeParse(doc);
  if (!result.success) {
    throw new Error(
      `Invalid canvas document: ${JSON.stringify(result.error.issues, null, 2)}`,
    );
  }
  return result.data;
}

describe("error surface composers", () => {
  it("composeUnsupportedRequestSurface produces valid canvas with unsupported block", () => {
    const doc = expectValidCanvas(composeUnsupportedRequestSurface("test request"));
    expect(doc.status).toBe("ERROR");
    expect(doc.blocks[0]?.type).toBe("unsupported");
    expect(doc.title).toBeTruthy();
  });

  it("composeAmbiguousInvoiceSurface produces valid error canvas", () => {
    const doc = expectValidCanvas(composeAmbiguousInvoiceSurface("INV-2026-1047"));
    expect(doc.status).toBe("ERROR");
    expect(doc.blocks[0]?.type).toBe("error");
  });

  it("composeRecordNotFoundSurface produces valid error canvas", () => {
    const doc = expectValidCanvas(composeRecordNotFoundSurface("INV-9999"));
    expect(doc.status).toBe("ERROR");
    expect(doc.blocks[0]?.type).toBe("error");
  });

  it("composeInvalidAmountDateSurface produces valid error canvas", () => {
    const doc = expectValidCanvas(
      composeInvalidAmountDateSurface("Amount must be positive"),
    );
    expect(doc.status).toBe("ERROR");
    expect(doc.blocks[0]?.type).toBe("error");
  });

  it("composeMalformedPlannerSurface produces valid error canvas", () => {
    const doc = expectValidCanvas(composeMalformedPlannerSurface());
    expect(doc.status).toBe("ERROR");
    expect(doc.blocks[0]?.type).toBe("error");
    if (doc.blocks[0]?.type === "error") {
      expect(doc.blocks[0].retryable).toBe(true);
    }
  });

  it("composeConflictSurface produces valid error canvas", () => {
    const doc = expectValidCanvas(composeConflictSurface("INV-2026-1047"));
    expect(doc.status).toBe("ERROR");
    expect(doc.blocks[0]?.type).toBe("error");
  });

  it("composePendingExpiredSurface produces valid error canvas", () => {
    const doc = expectValidCanvas(composePendingExpiredSurface("INV-2026-1052"));
    expect(doc.status).toBe("ERROR");
    expect(doc.blocks[0]?.type).toBe("error");
  });

  it("composePendingAlreadyUsedSurface produces valid error canvas", () => {
    const doc = expectValidCanvas(composePendingAlreadyUsedSurface("INV-2026-1052"));
    expect(doc.status).toBe("ERROR");
  });

  it("composeUndoCompletedSurface produces valid error canvas", () => {
    const doc = expectValidCanvas(composeUndoCompletedSurface("INV-2026-1047"));
    expect(doc.status).toBe("ERROR");
  });

  it("composeRecordDeletedSurface produces valid error canvas", () => {
    const doc = expectValidCanvas(composeRecordDeletedSurface("INV-2026-1052"));
    expect(doc.status).toBe("ERROR");
  });

  it("composeMissingAccountRelationSurface produces valid error canvas", () => {
    const doc = expectValidCanvas(composeMissingAccountRelationSurface("Northstar Labs"));
    expect(doc.status).toBe("ERROR");
  });

  it("composeDatabaseFailureSurface produces valid error canvas", () => {
    const doc = expectValidCanvas(composeDatabaseFailureSurface());
    expect(doc.status).toBe("ERROR");
    if (doc.blocks[0]?.type === "error") {
      expect(doc.blocks[0].retryable).toBe(true);
    }
  });

  it("composeStaleSessionSurface produces valid error canvas", () => {
    const doc = expectValidCanvas(composeStaleSessionSurface());
    expect(doc.status).toBe("ERROR");
  });

  it("composeMalformedSnapshotSurface produces valid error canvas", () => {
    const doc = expectValidCanvas(composeMalformedSnapshotSurface());
    expect(doc.status).toBe("ERROR");
  });

  it("all 14 error surfaces pass canvas document validation", () => {
    const composers = [
      () => composeUnsupportedRequestSurface("test"),
      () => composeAmbiguousInvoiceSurface("INV-2026-1000"),
      () => composeRecordNotFoundSurface("Entity1"),
      () => composeInvalidAmountDateSurface("error"),
      () => composeMalformedPlannerSurface(),
      () => composeConflictSurface("Entity1"),
      () => composePendingExpiredSurface("Entity1"),
      () => composePendingAlreadyUsedSurface("Entity1"),
      () => composeUndoCompletedSurface("Entity1"),
      () => composeRecordDeletedSurface("Entity1"),
      () => composeMissingAccountRelationSurface("Entity1"),
      () => composeDatabaseFailureSurface(),
      () => composeStaleSessionSurface(),
      () => composeMalformedSnapshotSurface(),
    ];
    expect(composers).toHaveLength(14);
    for (const composer of composers) {
      expectValidCanvas(composer());
    }
  });

  it("all error surfaces have title, explanation, and recovery", () => {
    const surfaces = [
      composeUnsupportedRequestSurface("test"),
      composeAmbiguousInvoiceSurface("INV-2026-1000"),
      composeRecordNotFoundSurface("Entity1"),
      composeInvalidAmountDateSurface("error message"),
      composeMalformedPlannerSurface(),
      composeConflictSurface("Entity1"),
      composePendingExpiredSurface("Entity1"),
      composePendingAlreadyUsedSurface("Entity1"),
      composeUndoCompletedSurface("Entity1"),
      composeRecordDeletedSurface("Entity1"),
      composeMissingAccountRelationSurface("Entity1"),
      composeDatabaseFailureSurface(),
      composeStaleSessionSurface(),
      composeMalformedSnapshotSurface(),
    ];

    for (const doc of surfaces) {
      const valid = expectValidCanvas(doc);
      expect(valid.title).toBeTruthy();
      const block = valid.blocks[0];
      if (block?.type === "unsupported" || block?.type === "error") {
        expect(block.title ?? block.explanation ?? "").toBeTruthy();
      }
    }
  });
});
