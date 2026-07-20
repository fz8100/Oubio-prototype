export type CreateUndoEligibility =
  | "ELIGIBLE"
  | "EDITED_SINCE_CREATE"
  | "INVOICE_MISSING"
  | "ALREADY_REVERTED"
  | "NOT_UNDOABLE";

export interface CreateUndoInput {
  actionLog: {
    id: string;
    actionType: string;
    entityType: string;
    targetId: string;
    status: string;
    undoAvailable: boolean;
    versionAtExecution: number | null;
  };
  currentInvoice:
    | {
        id: string;
        version: number;
      }
    | null
    | undefined;
}

export function evaluateCreateUndoEligibility(
  input: CreateUndoInput,
): CreateUndoEligibility {
  const { actionLog, currentInvoice } = input;

  if (actionLog.actionType !== "CREATE_INVOICE") return "NOT_UNDOABLE";
  if (actionLog.entityType !== "Invoice") return "NOT_UNDOABLE";
  if (actionLog.status === "REVERTED") return "ALREADY_REVERTED";
  if (actionLog.status === "REVERT_BLOCKED") return "NOT_UNDOABLE";
  if (actionLog.status !== "EXECUTED") return "NOT_UNDOABLE";
  if (!actionLog.undoAvailable) return "NOT_UNDOABLE";
  if (actionLog.versionAtExecution === null) return "NOT_UNDOABLE";

  if (!currentInvoice) return "INVOICE_MISSING";
  if (currentInvoice.id !== actionLog.targetId) return "INVOICE_MISSING";
  if (currentInvoice.version !== actionLog.versionAtExecution) {
    return "EDITED_SINCE_CREATE";
  }

  return "ELIGIBLE";
}

export function isCreateUndoEligible(eligibility: CreateUndoEligibility): boolean {
  return eligibility === "ELIGIBLE";
}
