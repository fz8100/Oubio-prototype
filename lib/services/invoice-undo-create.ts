import {
  ConditionalCheckFailedException,
  TransactionCanceledException,
} from "@aws-sdk/client-dynamodb";
import { runTransaction, TransactionConflictError } from "@/lib/dynamo/transactions";
import type { DataSource } from "@/lib/data-source";
import { getAppNow } from "@/lib/dates";
import { isConditionalCheckFailed, toAppError } from "@/lib/dynamo/errors";
import {
  centsDisplay,
  validateEligible,
  UndoNotEligibleError,
  UndoInvoiceMissingError,
  UndoConcurrentChangeError,
  type UndoResult,
} from "@/lib/services/invoice-undo";

export interface UndoInvoiceCreateOptions {
  actionLogId: string;
}

export async function undoInvoiceCreate(
  ds: DataSource,
  options: UndoInvoiceCreateOptions,
): Promise<UndoResult> {
  const log = await ds.actionLogs.getById(options.actionLogId);
  if (!log) throw new UndoNotEligibleError("Action log not found");
  validateEligible(log);
  if (log.actionType !== "CREATE_INVOICE")
    throw new UndoNotEligibleError("Not a create action");

  const current = await ds.invoices.getById(log.targetId);
  if (!current) throw new UndoInvoiceMissingError();
  if (current.version !== log.versionAtExecution) throw new UndoConcurrentChangeError();

  const restoredAt = getAppNow();
  const restoredAtIso = restoredAt.toISOString();

  try {
    if (ds.source === "dynamo") {
      await runTransaction([
        {
          Delete: {
            Key: { PK: current.PK, SK: current.SK },
            ConditionExpression: "attribute_exists(PK) AND #v = :expectedVersion",
            ExpressionAttributeNames: { "#v": "version" },
            ExpressionAttributeValues: { ":expectedVersion": current.version },
          },
        },
        {
          Update: {
            Key: { PK: log.PK, SK: log.SK },
            UpdateExpression: "SET #st = :status, #ra = :revertedAt",
            ExpressionAttributeNames: {
              "#st": "status",
              "#ra": "revertedAt",
            },
            ExpressionAttributeValues: {
              ":status": "REVERTED",
              ":revertedAt": restoredAtIso,
            },
          },
        },
      ]);
    } else {
      await ds.invoices.deleteById(current.id, current.version);
      await ds.actionLogs.markReverted(log.id, restoredAt);
    }
  } catch (error) {
    if (isUndoConflict(error)) throw new UndoConcurrentChangeError();
    throw toAppError(error);
  }

  return {
    actionLogId: log.id,
    entityId: current.id,
    entityType: "Invoice",
    entityLabel: current.invoiceNumber,
    operation: "CREATE",
    restoredFields: [
      { label: "Invoice deleted", from: current.invoiceNumber, restoredTo: "—" },
      { label: "Amount", from: centsDisplay(current.amountCents), restoredTo: "—" },
      { label: "Status", from: current.status, restoredTo: "—" },
    ],
    restoredVersion: 0,
    restoredAt: restoredAtIso,
  };
}

function isUndoConflict(error: unknown): boolean {
  if (error instanceof TransactionConflictError) return true;
  if (error instanceof TransactionCanceledException) {
    const reasons = error.CancellationReasons ?? [];
    return reasons.some((reason) => reason.Code === "ConditionalCheckFailed");
  }
  if (error instanceof ConditionalCheckFailedException) return true;
  return isConditionalCheckFailed(error);
}
