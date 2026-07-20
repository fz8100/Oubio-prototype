import type { CanvasDocument } from "@/lib/canvas/schema";
import { getAppNow } from "@/lib/dates";
import { t } from "@/locales";
import type { UndoResultDto } from "@/app/api/oubio/undo/[actionLogId]/schema";
import type { BlockedUndoData } from "@/lib/services/invoice-undo-blocked";

function generatedAt(): string {
  return getAppNow().toISOString();
}

let composerCounter = 0;
function nextId(prefix: string): string {
  composerCounter += 1;
  return `${prefix}-${composerCounter}-${Date.now()}`;
}

export function composeUndoReceipt(result: UndoResultDto): CanvasDocument {
  const isCreate = result.operation === "CREATE";

  return {
    id: nextId("undo-receipt"),
    requestLabel: isCreate
      ? t("canvas.undoCreateRequest")
      : t("canvas.undoUpdateRequest"),
    title: isCreate
      ? t("canvas.undoCreateReceiptTitle")
      : t("canvas.undoUpdateReceiptTitle"),
    subtitle: t("canvas.undoReceiptSubtitle", {
      entity: result.entityLabel,
    }),
    status: "SUCCESS",
    generatedAt: generatedAt(),
    blocks: [
      {
        type: "undo_receipt",
        id: "undo-receipt-block",
        title: isCreate
          ? t("canvas.undoCreateReceiptTitle")
          : t("canvas.undoUpdateReceiptTitle"),
        entityType: result.entityType,
        entityLabel: result.entityLabel,
        restoredFields: result.restoredFields,
        actionLogId: result.actionLogId,
        restoredVersion: result.restoredVersion,
        restoredAt: result.restoredAt,
      },
    ],
  };
}

export function composeManualReview(data: BlockedUndoData): CanvasDocument {
  const timestamp = new Date(data.actionTimestamp).toLocaleString("en-US", {
    timeZone: "UTC",
  });

  return {
    id: nextId("manual-review"),
    requestLabel: t("canvas.undoBlockedRequestLabel"),
    title: t("canvas.reviewRequired"),
    subtitle: t("canvas.undoBlockedSubtitle", {
      entity: data.entityLabel,
      timestamp,
    }),
    status: "REVIEW_REQUIRED",
    generatedAt: generatedAt(),
    blocks: [
      {
        type: "manual_review",
        id: "manual-review-block",
        title: t("canvas.reviewRequired"),
        explanation: t("canvas.reviewExplanation"),
        entityType: data.entityType,
        entityLabel: data.entityLabel,
        actionTimestamp: data.actionTimestamp,
        expectedVersion: data.expectedVersion,
        currentVersion: data.currentVersion,
        comparison: data.comparison,
        changedAfterAction: data.changedAfterAction,
      },
    ],
  };
}
