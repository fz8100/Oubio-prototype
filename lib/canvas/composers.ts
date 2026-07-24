import type { CanvasDocument } from "@/lib/canvas/schema";
import { t } from "@/locales";
import { generatedAt, nextId } from "./composers-shared";

export { composeDashboardSurface } from "./composers-dashboard";

export {
  composeInvoiceCreateFormSurface,
  composeInvoiceCreateReceiptSurface,
  type InvoiceCreateFormOptions,
  type InvoiceCreateFormPrefill,
  type InvoiceCreateReceiptData,
} from "./composers-invoice-create";

export {
  composeInvoiceUpdateReceiptSurface,
  type InvoiceUpdateReceiptData,
  type InvoiceStatusLiteral,
} from "./composers-invoice-update";

export { composeUndoReceipt, composeManualReview } from "./composers-undo";

export {
  composeDeleteConfirmation,
  composeDeleteReceipt,
  composeRecordChanged,
  composeExpiredSurface,
  type DeleteConfirmationData,
  type DeleteReceiptData,
} from "./composers-delete";

export {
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
  composeBatchUpdateNotSupportedSurface,
  composeNothingToUndoSurface,
  composeCapabilitiesSurface,
  composeOutOfScopeSurface,
} from "./composers-errors";

const UNSUPPORTED_EXAMPLES: string[] = [
  "How many invoices are pending?",
  "Show overdue invoices above $5,000.",
  "Compare paid and overdue invoices this month.",
  "Create an invoice for Northstar Labs for $8,500.",
  "Mark invoice INV-2026-1047 as paid.",
  "Delete invoice INV-2026-1052.",
];

export function composeUnsupportedSurface(humanReadable: string): CanvasDocument {
  return {
    id: nextId("unsupported"),
    requestLabel: humanReadable,
    title: t("canvas.unsupportedTitle"),
    subtitle: t("canvas.unsupportedExplanation"),
    status: "ERROR",
    generatedAt: generatedAt(),
    blocks: [
      {
        type: "unsupported",
        id: "unsupported-block",
        title: t("canvas.unsupportedTitle"),
        explanation: t("canvas.unsupportedPlannerExplanation"),
        examples: UNSUPPORTED_EXAMPLES,
        recoveryLabel: t("canvas.unsupportedRecovery"),
      },
    ],
  };
}

export function composeErrorSurface(message: string, retryable: boolean): CanvasDocument {
  return {
    id: nextId("error"),
    requestLabel: message,
    title: t("canvas.errorTitle"),
    status: "ERROR",
    generatedAt: generatedAt(),
    blocks: [
      {
        type: "error",
        id: "error-block",
        code: "EXECUTION_ERROR",
        title: t("canvas.errorTitle"),
        explanation: message,
        recoveryLabel: retryable ? t("canvas.retryAction") : t("canvas.rephraseRequest"),
        retryable,
      },
    ],
  };
}
