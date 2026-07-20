import type { CanvasDocument } from "@/lib/canvas/schema";
import { getAppNow } from "@/lib/dates";
import { t } from "@/locales";
import type { UndoResultDto } from "@/app/api/oubio/undo/[actionLogId]/schema";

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
