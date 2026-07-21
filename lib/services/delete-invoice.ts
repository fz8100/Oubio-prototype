import {
  ConditionalCheckFailedException,
  TransactionCanceledException,
} from "@aws-sdk/client-dynamodb";
import { newId } from "@/lib/dynamo/ids";
import { isoOf, inverseIso } from "@/lib/dynamo/dates";
import { runTransaction, TransactionConflictError } from "@/lib/dynamo/transactions";
import type { DataSource } from "@/lib/data-source";
import { PendingActionRepository } from "@/lib/dynamo/repositories/pending-actions";
import { ActionLogRepository } from "@/lib/dynamo/repositories/action-logs";
import { SNAPSHOT_SCHEMA_VERSION } from "@/lib/snapshots/schema";
import { getAppNow } from "@/lib/dates";
import { centsDisplay } from "@/lib/services/invoice-undo";
import { AppError } from "@/lib/errors";
import type { InvoiceSnapshot } from "@/lib/snapshots/schema";
import type { InvoiceRow } from "@/lib/queries/invoices";
import {
  deletePayloadSchema,
  hashPayload,
  validateDeletePayload,
  type DeletePayload,
} from "@/lib/services/delete-hash";
import { isConditionalCheckFailed, toAppError } from "@/lib/dynamo/errors";

export type { DeletePayload } from "@/lib/services/delete-hash";
export { stableJsonStringify, hashPayload } from "@/lib/services/delete-hash";

const PENDING_ACTION_EXPIRY_MINUTES = 5;

function expiryDate(): Date {
  const now = getAppNow();
  return new Date(now.getTime() + PENDING_ACTION_EXPIRY_MINUTES * 60 * 1000);
}

function formatDueAt(date: string | Date): string {
  const value = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(value);
}

export class DeletePendingExpiredError extends AppError {
  constructor() {
    super("EXPIRED", "The confirmation has expired.");
  }
}

export class DeletePendingAlreadyUsedError extends AppError {
  constructor() {
    super("ALREADY_USED", "This confirmation has already been used.");
  }
}

export class DeletePendingCancelledError extends AppError {
  constructor() {
    super("CONFLICT", "This confirmation has been cancelled.");
  }
}

export class DeletePendingHashMismatchError extends AppError {
  constructor() {
    super("CONFLICT", "The confirmation payload does not match the pending action.");
  }
}

export class DeletePendingVersionChangedError extends AppError {
  constructor() {
    super("CONFLICT", "Record changed");
  }
}

export class DeleteTargetNotFoundError extends AppError {
  constructor() {
    super("NOT_FOUND", "The invoice to delete was not found.");
  }
}

export interface PrepareDeleteInvoiceOptions {
  command: string;
  invoice: InvoiceRow;
}

export interface PreparedDelete {
  pendingActionId: string;
  expiresAt: string;
  payload: DeletePayload;
}

export async function prepareDeleteInvoice(
  ds: DataSource,
  options: PrepareDeleteInvoiceOptions,
): Promise<PreparedDelete> {
  const { command, invoice } = options;
  const payload: DeletePayload = {
    schemaVersion: SNAPSHOT_SCHEMA_VERSION,
    targetId: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    accountId: invoice.accountId,
    accountName: invoice.accountName,
    amountCents: invoice.amountCents,
    status: invoice.status,
    dueAt: formatDueAt(invoice.dueAt),
    expectedVersion: invoice.version,
  };

  const validatedPayload = deletePayloadSchema.parse(payload);
  const payloadHash = hashPayload(validatedPayload);
  const expires = expiryDate();
  const id = newId();

  const item = PendingActionRepository.toItem({
    id,
    command,
    actionType: "DELETE_INVOICE",
    entityTypeValue: "Invoice",
    targetId: invoice.id,
    entityLabel: invoice.invoiceNumber,
    expectedVersion: invoice.version,
    resolvedPayload: JSON.stringify(validatedPayload),
    payloadHash,
    payloadSchemaVersion: SNAPSHOT_SCHEMA_VERSION,
    status: "PENDING",
    expiresAt: expires,
    createdAt: getAppNow(),
    executedAt: null,
  });
  await ds.pendingActions.create(item);

  return {
    pendingActionId: id,
    expiresAt: expires.toISOString(),
    payload: validatedPayload,
  };
}

export function validatePendingForExecution(pendingAction: {
  id: string;
  status: string;
  expiresAt: string;
  payloadHash: string;
  resolvedPayload: string;
  expectedVersion: number;
}): DeletePayload {
  if (pendingAction.status === "EXECUTED") {
    throw new DeletePendingAlreadyUsedError();
  }
  if (pendingAction.status === "CANCELLED") {
    throw new DeletePendingCancelledError();
  }
  if (pendingAction.status === "EXPIRED") {
    throw new DeletePendingExpiredError();
  }
  if (pendingAction.status !== "PENDING") {
    throw new DeletePendingAlreadyUsedError();
  }

  const now = getAppNow();
  if (now > new Date(pendingAction.expiresAt)) {
    throw new DeletePendingExpiredError();
  }

  return validateDeletePayload(pendingAction);
}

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

  const claimedPending = {
    ...pending,
    status: "EXECUTED" as const,
    executedAt: now,
  };

  try {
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
  } catch (error) {
    if (isDeleteConflict(error)) {
      throw new DeletePendingAlreadyUsedError();
    }
    throw toAppError(error);
  }

  void claimedPending;
  void isoOf;
  void inverseIso;

  return {
    actionLogId: log.id,
    entityLabel: invoice.invoiceNumber,
    summaryFields: [
      { label: "Invoice #", value: invoice.invoiceNumber },
      { label: "Account", value: payload.accountName },
      { label: "Amount", value: centsDisplay(invoice.amountCents) },
      { label: "Status", value: invoice.status },
      { label: "Due", value: formatDueAt(invoice.dueAt) },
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
