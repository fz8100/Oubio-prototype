import {
  ConditionalCheckFailedException,
  TransactionCanceledException,
} from "@aws-sdk/client-dynamodb";
import { newId } from "@/lib/dynamo/ids";
import { runTransaction, TransactionConflictError } from "@/lib/dynamo/transactions";
import type { DataSource } from "@/lib/data-source";
import { ActionLogRepository } from "@/lib/dynamo/repositories/action-logs";
import { SNAPSHOT_SCHEMA_VERSION } from "@/lib/snapshots/schema";
import { getAppNow } from "@/lib/dates";
import { centsDisplay } from "@/lib/services/invoice-undo";
import { AppError } from "@/lib/errors";
import type { InvoiceSnapshot } from "@/lib/snapshots/schema";
import { isConditionalCheckFailed, toAppError } from "@/lib/dynamo/errors";
import {
  DeletePendingAlreadyUsedError,
  DeletePendingExpiredError,
  DeleteTargetNotFoundError,
  DeletePendingVersionChangedError,
  formatDueAtForReceipt,
} from "@/lib/services/delete-invoice-errors";
import { validatePendingForExecution } from "@/lib/services/delete-invoice-prepare";

export interface ExecuteDeleteInvoiceOptions {
  pendingActionId: string;
}

export interface DeleteReceiptData {
  actionLogId: string;
  entityLabel: string;
  summaryFields: Array<{ label: string; value: string }>;
  undoAvailable: boolean;
  deletedAt: string;
}

export async function executeDeleteInvoice(
  ds: DataSource,
  options: ExecuteDeleteInvoiceOptions,
): Promise<DeleteReceiptData> {
  const pending = await ds.pendingActions.getById(options.pendingActionId);
  if (!pending) {
    throw new AppError("NOT_FOUND", "Pending action not found.");
  }
  const payload = validatePendingForExecution(pending);
  const invoice = await ds.invoices.getById(payload.targetId);
  if (!invoice) {
    throw new DeleteTargetNotFoundError();
  }

  if (invoice.version !== pending.expectedVersion) {
    await ds.pendingActions.updateStatus(pending.id, "CANCELLED");
    throw new DeletePendingVersionChangedError();
  }

  const now = getAppNow();
  const claimedAtIso = now.toISOString();
  const beforeSnapshot: InvoiceSnapshot = {
    schemaVersion: SNAPSHOT_SCHEMA_VERSION,
    invoiceNumber: invoice.invoiceNumber,
    accountId: invoice.accountId,
    amountCents: invoice.amountCents,
    status: invoice.status as InvoiceSnapshot["status"],
    description: invoice.description,
    issuedAt: invoice.issuedAt.slice(0, 10),
    dueAt: invoice.dueAt.slice(0, 10),
  };

  const newActionLogId = newId();
  const log = ActionLogRepository.toItem({
    id: newActionLogId,
    command: pending.command,
    actionType: "DELETE_INVOICE",
    entityTypeValue: "Invoice",
    targetId: invoice.id,
    entityLabel: invoice.invoiceNumber,
    beforeState: JSON.stringify(beforeSnapshot),
    afterState: null,
    versionAtExecution: invoice.version,
    status: "EXECUTED",
    undoAvailable: true,
    failureReason: null,
    createdAt: now,
    revertedAt: null,
  });

  try {
    if (ds.source === "dynamo") {
      await runTransaction([
        {
          Update: {
            Key: { PK: pending.PK, SK: pending.SK },
            UpdateExpression: "SET #st = :status, #ea = :executedAt",
            ConditionExpression: "attribute_exists(PK) AND #st = :pendingStatus",
            ExpressionAttributeNames: {
              "#st": "status",
              "#ea": "executedAt",
            },
            ExpressionAttributeValues: {
              ":status": "EXECUTED",
              ":pendingStatus": "PENDING",
              ":executedAt": claimedAtIso,
            },
          },
        },
        {
          Delete: {
            Key: { PK: invoice.PK, SK: invoice.SK },
            ConditionExpression: "attribute_exists(PK) AND #v = :expectedVersion",
            ExpressionAttributeNames: { "#v": "version" },
            ExpressionAttributeValues: { ":expectedVersion": invoice.version },
          },
        },
        {
          Put: {
            Item: log,
            ConditionExpression: "attribute_not_exists(PK)",
          },
        },
      ]);
    } else {
      // Session source: apply the same logical writes sequentially so
      // the in-memory store ends up in the same state as the dynamo
      // transaction would have produced.
      await ds.pendingActions.updateStatus(pending.id, "EXECUTED", {
        executedAt: now,
      });
      await ds.invoices.deleteById(invoice.id, invoice.version);
      await ds.actionLogs.create(log);
    }
  } catch (error) {
    if (isDeleteConflict(error)) {
      throw new DeletePendingAlreadyUsedError();
    }
    throw toAppError(error);
  }

  return {
    actionLogId: log.id,
    entityLabel: invoice.invoiceNumber,
    summaryFields: [
      { label: "Invoice #", value: invoice.invoiceNumber },
      { label: "Account", value: payload.accountName },
      { label: "Amount", value: centsDisplay(invoice.amountCents) },
      { label: "Status", value: invoice.status },
      { label: "Due", value: formatDueAtForReceipt(invoice.dueAt) },
    ],
    undoAvailable: true,
    deletedAt: claimedAtIso,
  };
}

function isDeleteConflict(error: unknown): boolean {
  if (error instanceof TransactionConflictError) return true;
  if (error instanceof TransactionCanceledException) {
    const reasons = error.CancellationReasons ?? [];
    return reasons.some((reason) => reason.Code === "ConditionalCheckFailed");
  }
  if (error instanceof ConditionalCheckFailedException) return true;
  return isConditionalCheckFailed(error);
}

export async function cancelPendingAction(
  ds: DataSource,
  pendingActionId: string,
): Promise<void> {
  const pending = await ds.pendingActions.getById(pendingActionId);
  if (!pending) {
    throw new AppError("NOT_FOUND", "Pending action not found.");
  }
  if (pending.status !== "PENDING") {
    throw new DeletePendingAlreadyUsedError();
  }

  const now = getAppNow();
  if (now > new Date(pending.expiresAt)) {
    await ds.pendingActions.updateStatus(pending.id, "EXPIRED");
    throw new DeletePendingExpiredError();
  }
  await ds.pendingActions.updateStatus(pending.id, "CANCELLED");
}
