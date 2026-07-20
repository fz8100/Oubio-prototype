import type { CanvasDocument } from "@/lib/canvas/schema";
import { t } from "@/locales";
import { getAppNow } from "@/lib/dates";
import type { DeletePayload } from "@/lib/services/delete-invoice";

let composerCounter = 0;
function nextId(prefix: string): string {
  composerCounter += 1;
  return `${prefix}-${composerCounter}-${Date.now()}`;
}

function generatedAt(): string {
  return getAppNow().toISOString();
}

// ── Delete Confirmation ──

export interface DeleteConfirmationData {
  pendingActionId: string;
  expiresAt: string;
  payload: DeletePayload;
}

export function composeDeleteConfirmation(data: DeleteConfirmationData): CanvasDocument {
  return {
    id: nextId("delete-confirm"),
    requestLabel: t("canvas.deleteInvoiceRequest", {
      invoice: data.payload.invoiceNumber,
    }),
    title: t("canvas.confirmDeletion"),
    subtitle: t("canvas.deleteWarning"),
    status: "AWAITING_CONFIRMATION",
    generatedAt: generatedAt(),
    blocks: [
      {
        type: "delete_confirmation",
        id: "delete-confirm-block",
        pendingActionId: data.pendingActionId,
        title: t("canvas.confirmDeletion"),
        warning: t("canvas.deleteWarning"),
        entityType: "Invoice",
        entityLabel: data.payload.invoiceNumber,
        summaryFields: [
          { label: t("canvas.invoiceNumber"), value: data.payload.invoiceNumber },
          { label: t("canvas.account"), value: data.payload.accountName },
          {
            label: t("canvas.amount"),
            value: `$${(data.payload.amountCents / 100).toLocaleString("en-US", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}`,
          },
          { label: t("canvas.status"), value: data.payload.status },
          { label: t("canvas.dueDate"), value: data.payload.dueAt },
        ],
        acknowledgementLabel: t("canvas.acknowledgeDeletion"),
        confirmLabel: t("canvas.deleteConfirm"),
        cancelLabel: t("canvas.cancel"),
        expiresAt: data.expiresAt,
      },
    ],
  };
}

// ── Delete Receipt ──

export interface DeleteReceiptData {
  actionLogId: string;
  entityLabel: string;
  summaryFields: Array<{ label: string; value: string }>;
  undoAvailable: boolean;
  deletedAt: string;
}

export function composeDeleteReceipt(data: DeleteReceiptData): CanvasDocument {
  return {
    id: nextId("delete-receipt"),
    requestLabel: t("canvas.deleteInvoiceRequest", {
      invoice: data.entityLabel,
    }),
    title: t("canvas.deletionReceipt"),
    subtitle: t("canvas.deleteReceiptSubtitle", {
      invoice: data.entityLabel,
    }),
    status: "SUCCESS",
    generatedAt: generatedAt(),
    blocks: [
      {
        type: "delete_receipt",
        id: "delete-receipt-block",
        title: t("canvas.deletionReceipt"),
        entityType: "Invoice",
        entityLabel: data.entityLabel,
        summaryFields: data.summaryFields,
        actionLogId: data.actionLogId,
        undoAvailable: data.undoAvailable,
        prototypeNotice: t("canvas.prototypeNotice"),
      },
    ],
  };
}

// ── Record Changed (version mismatch) ──

export function composeRecordChanged(
  _pendingActionId: string,
  entityLabel: string,
): CanvasDocument {
  return {
    id: nextId("record-changed"),
    requestLabel: t("canvas.deleteInvoiceRequest", {
      invoice: entityLabel,
    }),
    title: t("canvas.recordChanged"),
    subtitle: t("canvas.recordChangedExplanation"),
    status: "ERROR",
    generatedAt: generatedAt(),
    blocks: [
      {
        type: "error",
        id: "record-changed-block",
        code: "RECORD_CHANGED",
        title: t("canvas.recordChanged"),
        explanation: t("canvas.recordChangedExplanation"),
        recoveryLabel: t("canvas.rephraseRequest"),
        retryable: false,
      },
    ],
  };
}

// ── Pending Expired ──

export function composeExpiredSurface(entityLabel: string): CanvasDocument {
  return {
    id: nextId("expired"),
    requestLabel: t("canvas.deleteInvoiceRequest", {
      invoice: entityLabel,
    }),
    title: t("canvas.confirmationExpired"),
    subtitle: t("canvas.confirmationExpiredExplanation"),
    status: "ERROR",
    generatedAt: generatedAt(),
    blocks: [
      {
        type: "error",
        id: "expired-block",
        code: "EXPIRED",
        title: t("canvas.confirmationExpired"),
        explanation: t("canvas.confirmationExpiredExplanation"),
        recoveryLabel: t("canvas.rephraseRequest"),
        retryable: false,
      },
    ],
  };
}
