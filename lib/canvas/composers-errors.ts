import type { CanvasDocument } from "@/lib/canvas/schema";
import { t } from "@/locales";
import { getAppNow } from "@/lib/dates";

let counter = 0;
function nextId(prefix: string): string {
  counter += 1;
  return `${prefix}-${counter}-${Date.now()}`;
}

function generatedAt(): string {
  return getAppNow().toISOString();
}

const EXAMPLE_COMMANDS: string[] = [
  "How many invoices are pending?",
  "Show overdue invoices above $5,000.",
  "Compare paid and overdue invoices this month.",
  "Create an invoice for Northstar Labs for $8,500 due August 15.",
  "Mark invoice INV-2026-1047 as paid.",
  "Delete invoice INV-2026-1052.",
];

/** Generic error canvas with title, explanation, and recovery CTA. */
function errorDoc(
  title: string,
  explanation: string,
  recoveryLabel: string,
  retryable: boolean,
): CanvasDocument {
  return {
    id: nextId("error-surface"),
    requestLabel: explanation,
    title,
    status: "ERROR",
    generatedAt: generatedAt(),
    blocks: [
      {
        type: "error",
        id: "error-block",
        code: "REGISTERED_ERROR",
        title,
        explanation,
        recoveryLabel,
        retryable,
      },
    ],
  };
}

/** Unsupported request — model couldn't classify. */
export function composeUnsupportedRequestSurface(humanReadable: string): CanvasDocument {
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
        examples: EXAMPLE_COMMANDS,
        recoveryLabel: t("canvas.unsupportedRecovery"),
      },
    ],
  };
}

/** Ambiguous invoice number. */
export function composeAmbiguousInvoiceSurface(invoiceNumber: string): CanvasDocument {
  return errorDoc(
    t("canvas.ambiguousInvoiceTitle"),
    t("canvas.ambiguousInvoiceExplanation", { invoice: invoiceNumber }),
    t("canvas.rephraseRequest"),
    false,
  );
}

/** Record not found. */
export function composeRecordNotFoundSurface(entityLabel: string): CanvasDocument {
  return errorDoc(
    t("canvas.notFoundTitle"),
    t("canvas.notFoundExplanation", { entity: entityLabel }),
    t("canvas.rephraseRequest"),
    false,
  );
}

/** Invalid amount or date. */
export function composeInvalidAmountDateSurface(message: string): CanvasDocument {
  return errorDoc(
    t("canvas.invalidInputTitle"),
    message,
    t("canvas.rephraseRequest"),
    false,
  );
}

/** Malformed planner output. */
export function composeMalformedPlannerSurface(): CanvasDocument {
  return errorDoc(
    t("canvas.plannerErrorTitle"),
    t("errors.plannerMalformed"),
    t("canvas.rephraseRequest"),
    true,
  );
}

/** Conditional update conflict before execution. */
export function composeConflictSurface(entityLabel: string): CanvasDocument {
  return errorDoc(
    t("canvas.conflictTitle"),
    t("canvas.conflictExplanation", { entity: entityLabel }),
    t("canvas.rephraseRequest"),
    false,
  );
}

/** Pending action expired. */
export function composePendingExpiredSurface(_entityLabel: string): CanvasDocument {
  return errorDoc(
    t("canvas.confirmationExpired"),
    t("canvas.confirmationExpiredExplanation"),
    t("canvas.rephraseRequest"),
    false,
  );
}

/** Pending action already used/cancelled. */
export function composePendingAlreadyUsedSurface(_entityLabel: string): CanvasDocument {
  return errorDoc(
    t("canvas.confirmationUsedTitle"),
    t("errors.pendingAlreadyUsed"),
    t("canvas.rephraseRequest"),
    false,
  );
}

/** Undo already completed. */
export function composeUndoCompletedSurface(_entityLabel: string): CanvasDocument {
  return errorDoc(
    t("canvas.undoCompletedTitle"),
    t("errors.undoCompleted"),
    t("canvas.openInCrmAction"),
    false,
  );
}

/** Record deleted before undo. */
export function composeRecordDeletedSurface(_entityLabel: string): CanvasDocument {
  return errorDoc(
    t("canvas.recordDeletedTitle"),
    t("errors.recordDeleted"),
    t("canvas.rephraseRequest"),
    false,
  );
}

/** Missing account relation during restore. */
export function composeMissingAccountRelationSurface(
  _entityLabel: string,
): CanvasDocument {
  return errorDoc(
    t("canvas.missingAccountTitle"),
    t("errors.missingAccountRelation"),
    t("canvas.rephraseRequest"),
    false,
  );
}

/** Database/API failure. */
export function composeDatabaseFailureSurface(): CanvasDocument {
  return errorDoc(
    t("canvas.databaseErrorTitle"),
    t("errors.databaseFailure"),
    t("canvas.retryAction"),
    true,
  );
}

/** Stale session Canvas reference. */
export function composeStaleSessionSurface(): CanvasDocument {
  return errorDoc(
    t("canvas.staleSessionTitle"),
    t("errors.staleSession"),
    t("canvas.rephraseRequest"),
    false,
  );
}

/** Invalid/malformed stored snapshot. */
export function composeMalformedSnapshotSurface(): CanvasDocument {
  return errorDoc(
    t("canvas.snapshotErrorTitle"),
    t("errors.malformedSnapshot"),
    t("canvas.rephraseRequest"),
    false,
  );
}
