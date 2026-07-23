import type { DataSource } from "@/lib/data-source";
import type { CanvasDocument } from "@/lib/canvas/schema";
import {
  composeUndoReceipt,
  composeManualReview,
  composeErrorSurface,
  composeNothingToUndoSurface,
} from "@/lib/canvas/composers";
import {
  undoLast,
  undoInvoiceUpdate,
  UndoNotEligibleError,
  UndoConcurrentChangeError,
  type UndoResult,
} from "@/lib/services/invoice-undo";
import { undoInvoiceCreate } from "@/lib/services/invoice-undo-create";
import {
  blockUndoInvoiceUpdate,
  blockUndoInvoiceCreate,
} from "@/lib/services/invoice-undo-blocked";
import { restoreDeletedInvoice } from "@/lib/services/delete-restore";

export interface UndoRunInput {
  actionType?: "UPDATE_INVOICE" | "CREATE_INVOICE" | "DELETE_INVOICE";
}

function undoReceiptFromResult(
  result: UndoResult,
): ReturnType<typeof composeUndoReceipt> {
  return composeUndoReceipt({
    actionLogId: result.actionLogId,
    entityId: result.entityId,
    entityType: result.entityType,
    entityLabel: result.entityLabel,
    operation: result.operation,
    restoredFields: result.restoredFields,
    restoredVersion: result.restoredVersion,
    restoredAt: result.restoredAt,
  });
}

export async function handleUndoRun(
  ds: DataSource,
  input: UndoRunInput,
): Promise<CanvasDocument> {
  try {
    const entityType = "Invoice";
    const actionType = input.actionType ?? "UPDATE_INVOICE";
    const last = await undoLast(ds, { entityType, actionType });

    if (!last) {
      return composeNothingToUndoSurface();
    }

    if (last.actionType === "UPDATE_INVOICE") {
      try {
        const result = await undoInvoiceUpdate(ds, { actionLogId: last.actionLogId });
        return undoReceiptFromResult(result);
      } catch (undoError) {
        if (undoError instanceof UndoConcurrentChangeError) {
          const blocked = await blockUndoInvoiceUpdate(ds, {
            actionLogId: last.actionLogId,
          });
          return composeManualReview(blocked);
        }
        if (undoError instanceof UndoNotEligibleError) {
          return composeErrorSurface(undoError.message, false);
        }
        throw undoError;
      }
    }

    if (last.actionType === "CREATE_INVOICE") {
      try {
        const result = await undoInvoiceCreate(ds, { actionLogId: last.actionLogId });
        return undoReceiptFromResult(result);
      } catch (undoError) {
        if (undoError instanceof UndoConcurrentChangeError) {
          const blocked = await blockUndoInvoiceCreate(ds, {
            actionLogId: last.actionLogId,
          });
          return composeManualReview(blocked);
        }
        if (undoError instanceof UndoNotEligibleError) {
          return composeErrorSurface(undoError.message, false);
        }
        throw undoError;
      }
    }

    if (last.actionType === "DELETE_INVOICE") {
      try {
        const result = await restoreDeletedInvoice(ds, { actionLogId: last.actionLogId });
        return composeUndoReceipt({
          actionLogId: result.actionLogId,
          entityId: result.entityId,
          entityType: result.entityType,
          entityLabel: result.entityLabel,
          operation: result.operation,
          restoredFields: result.restoredFields,
          restoredVersion: result.restoredVersion,
          restoredAt: result.restoredAt,
        });
      } catch (undoError) {
        if (undoError instanceof UndoNotEligibleError) {
          return composeErrorSurface(undoError.message, false);
        }
        throw undoError;
      }
    }

    return composeErrorSurface("Undo is not supported for this action type.", false);
  } catch (error) {
    if (error instanceof UndoNotEligibleError) {
      return composeErrorSurface(error.message, false);
    }
    throw error;
  }
}
