import type { CanvasDocument } from "@/lib/canvas/schema";
import { t } from "@/locales";
import { generatedAt, nextId } from "./composers-shared";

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

const CAPABILITY_TASKS = [
  { label: "Show overdue invoices", description: "List all overdue invoices", icon: "table" as const, command: "Show overdue invoices" },
  { label: "Invoices for an account", description: "Filter invoices by customer", icon: "table" as const, command: "Invoices for Acme Robotics" },
  { label: "Cross-entity filtering", description: "Combine account and invoice filters", icon: "chart" as const, command: "Overdue invoices for at-risk accounts" },
  { label: "Update an invoice", description: "Change status, amount, or due date", icon: "action" as const, command: "Mark INV-2026-1047 as paid" },
  { label: "Compare statuses", description: "Compare paid vs overdue this month", icon: "chart" as const, command: "Compare paid and overdue" },
  { label: "View invoice details", description: "See full details for an invoice", icon: "form" as const, command: "Show INV-2026-1043 details" },
];

/** Capabilities / onboarding surface for help and greeting prompts. */
export function composeCapabilitiesSurface(): CanvasDocument {
  return {
    id: nextId("capabilities"),
    requestLabel: "What can you do?",
    title: "What can you do?",
    subtitle: "Here are some things you can ask Oubio to do.",
    status: "READY",
    generatedAt: generatedAt(),
    blocks: [
      {
        type: "empty_state",
        id: "capabilities-block",
        title: "Oubio capabilities",
        description: "Try any of these example tasks to get started.",
        tasks: CAPABILITY_TASKS,
      },
    ],
  };
}

/**
 * Out-of-scope surface: the request is not about this workspace's invoices or
 * accounts. Tells the user directly and lists what Oubio can actually do,
 * instead of fabricating an answer.
 */
export function composeOutOfScopeSurface(request: string): CanvasDocument {
  return {
    id: nextId("out-of-scope"),
    requestLabel: request,
    title: "That's outside what I can help with",
    subtitle:
      "I'm Oubio's analyst for your invoices and accounts — I can't help with that request. Here's what I can do:",
    status: "READY",
    generatedAt: generatedAt(),
    blocks: [
      {
        type: "empty_state",
        id: "out-of-scope-block",
        title: "What Oubio can do",
        description: "I work with the invoices and accounts in this workspace. Try one of these:",
        tasks: CAPABILITY_TASKS,
      },
    ],
  };
}

/** Nothing to undo. */
export function composeNothingToUndoSurface(): CanvasDocument {
  return {
    id: nextId("undo-empty"),
    requestLabel: "Nothing to undo",
    title: "Nothing to undo",
    subtitle: "No eligible action found to undo. Make a change first, then try undoing it.",
    status: "READY",
    generatedAt: generatedAt(),
    blocks: [
      {
        type: "empty_state",
        id: "undo-empty-block",
        title: "Nothing to undo",
        description: "No eligible action found to undo. Make a change first, then try undoing it.",
        tasks: [
          { label: "Update an invoice", description: "E.g. mark INV-2026-1047 as paid", icon: "action", command: "mark INV-2026-1047 as paid" },
          { label: "Delete an invoice", description: "E.g. delete INV-2026-1052", icon: "action", command: "delete INV-2026-1052" },
        ],
      },
    ],
  };
}

/** Batch updates are not supported. */
export function composeBatchUpdateNotSupportedSurface(
  invoiceNumbers: string[],
): CanvasDocument {
  const list = invoiceNumbers.map((n) => `"${n}"`).join(", ");
  return errorDoc(
    "Batch updates not supported",
    `Updating multiple invoices at once is not yet supported. ` +
      `The following invoices were detected: ${list}. ` +
      `Please update them one at a time.`,
    "Please rephrase your request.",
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
