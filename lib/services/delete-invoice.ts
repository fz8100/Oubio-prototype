/**
 * Barrel module for the delete-invoice service.
 *
 * Splits the larger implementation across three focused files:
 * - `delete-invoice-errors.ts`   — typed error classes and shared helpers
 * - `delete-invoice-prepare.ts`  — prepare + validate-pending flow
 * - `delete-invoice-execute.ts`  — execute transaction + cancel
 *
 * Re-exporting the public surface here keeps the existing import
 * paths (`@/lib/services/delete-invoice`) stable.
 */
export {
  DeletePendingExpiredError,
  DeletePendingAlreadyUsedError,
  DeletePendingCancelledError,
  DeletePendingHashMismatchError,
  DeletePendingVersionChangedError,
  DeleteTargetNotFoundError,
  PENDING_ACTION_EXPIRY_MINUTES,
  pendingActionExpiryDate,
  formatDueAtForReceipt,
  type PendingActionLike,
} from "@/lib/services/delete-invoice-errors";

export {
  prepareDeleteInvoice,
  validatePendingForExecution,
  hashPayload,
  stableJsonStringify,
  type PrepareDeleteInvoiceOptions,
  type PreparedDelete,
  type DeletePayload,
} from "@/lib/services/delete-invoice-prepare";

export {
  executeDeleteInvoice,
  cancelPendingAction,
  type ExecuteDeleteInvoiceOptions,
  type DeleteReceiptData,
} from "@/lib/services/delete-invoice-execute";
