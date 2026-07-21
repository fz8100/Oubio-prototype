import {
  ConditionalCheckFailedException,
  TransactionCanceledException,
} from "@aws-sdk/client-dynamodb";
import { inverseIso } from "@/lib/dynamo/dates";
import { runTransaction, TransactionConflictError } from "@/lib/dynamo/transactions";
import type { DataSource } from "@/lib/data-source";
import { invoiceSnapshotSchema } from "@/lib/snapshots/schema";
import { utcMidnightFromDateOnly, getAppNow } from "@/lib/dates";
import { isConditionalCheckFailed, toAppError } from "@/lib/dynamo/errors";
import type { InvoiceSnapshot } from "@/lib/snapshots/schema";
import type { ActionLogItem } from "@/lib/dynamo/entities";

export interface UndoResult {
  actionLogId: string;
  entityId: string;
  entityType: "Invoice";
  entityLabel: string;
  operation: "UPDATE" | "CREATE";
  restoredFields: Array<{ label: string; from: string; restoredTo: string }>;
  restoredVersion: number;
  restoredAt: string;
}

export interface ComparisonRow {
  label: string;
  value: string;
}

export interface ChangedField {
  field: string;
  oubioValue: string;
  currentValue: string;
}

export interface BlockedUndoData {
  actionLogId: string;
  entityType: "Invoice";
  entityLabel: string;
  actionTimestamp: string;
  expectedVersion: number;
  currentVersion: number;
  comparison: {
    beforeOubio: ComparisonRow[];
    afterOubio: ComparisonRow[];
    currentRecord: ComparisonRow[];
  };
  changedAfterAction: ChangedField[];
}

export interface UndoLastResult {
  actionLogId: string;
  entityType: string;
  actionType: string;
}

export class UndoNotEligibleError extends Error {
  constructor(reason: string) {
    super(`Undo not eligible: ${reason}`);
    this.name = "UndoNotEligibleError";
  }
}

export class UndoSnapshotMalformedError extends UndoNotEligibleError {
  constructor() {
    super("The stored snapshot is malformed");
    this.name = "UndoSnapshotMalformedError";
  }
}

export class UndoConcurrentChangeError extends UndoNotEligibleError {
  constructor() {
    super("Record changed after the original action; undo blocked");
    this.name = "UndoConcurrentChangeError";
  }
}

export class UndoAccountMissingError extends UndoNotEligibleError {
  constructor() {
    super("Required account no longer exists");
    this.name = "UndoAccountMissingError";
  }
}

export class UndoInvoiceMissingError extends UndoNotEligibleError {
  constructor() {
    super("Invoice to undo no longer exists");
    this.name = "UndoInvoiceMissingError";
  }
}

export function parseSnapshot(raw: string | null): InvoiceSnapshot {
  if (!raw) throw new UndoSnapshotMalformedError();
  try {
    const parsed = invoiceSnapshotSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) throw new UndoSnapshotMalformedError();
    return parsed.data;
  } catch {
    throw new UndoSnapshotMalformedError();
  }
}

export function centsDisplay(cents: number): string {
  return `$${(cents / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

const FIELD_LABEL: Record<string, string> = {
  accountId: "Account ID",
  amountCents: "Amount",
  status: "Status",
  issuedAt: "Issue date",
  dueAt: "Due date",
  description: "Description",
};

export interface UndoLastOptions {
  entityType?: string;
  actionType?: string;
}

export async function undoLast(
  ds: DataSource,
  options: UndoLastOptions = {},
): Promise<UndoLastResult | null> {
  const entityTypeValue =
    options.entityType === "Account"
      ? "Account"
      : options.entityType === "Invoice"
        ? "Invoice"
        : undefined;
  const actionType = options.actionType as
    "CREATE_INVOICE" | "UPDATE_INVOICE" | "DELETE_INVOICE" | undefined;
  const log = await ds.actionLogs.findLastUndoable({
    entityTypeValue,
    actionType,
  });
  if (!log) return null;
  return {
    actionLogId: log.id,
    entityType: log.entityTypeValue,
    actionType: log.actionType,
  };
}

export function validateEligible(actionLog: {
  status: string;
  undoAvailable: boolean;
  versionAtExecution: number | null;
}): void {
  if (actionLog.status !== "EXECUTED")
    throw new UndoNotEligibleError("Not in EXECUTED status");
  if (!actionLog.undoAvailable) throw new UndoNotEligibleError("Undo not available");
  if (actionLog.versionAtExecution === null)
    throw new UndoNotEligibleError("Missing version at execution");
}

export interface UndoInvoiceUpdateOptions {
  actionLogId: string;
}

export async function undoInvoiceUpdate(
  ds: DataSource,
  options: UndoInvoiceUpdateOptions,
): Promise<UndoResult> {
  const log = await ds.actionLogs.getById(options.actionLogId);
  if (!log) throw new UndoNotEligibleError("Action log not found");
  validateEligible(log);
  const snapshot = parseSnapshot(log.beforeState);

  const current = await ds.invoices.getById(log.targetId);
  if (!current) throw new UndoInvoiceMissingError();
  if (current.version !== log.versionAtExecution) throw new UndoConcurrentChangeError();

  const restoredFields: UndoResult["restoredFields"] = [];
  const restoredAt = getAppNow();
  const restoredAtIso = restoredAt.toISOString();
  const newVersion = current.version + 1;

  const fromDate = utcMidnightFromDateOnly(snapshot.issuedAt);
  const toDate = utcMidnightFromDateOnly(snapshot.dueAt);

  const updatedItem: Record<string, unknown> = {
    ...current,
    version: newVersion,
    updatedAt: restoredAtIso,
  };

  function pushField(key: string, from: string, to: string) {
    restoredFields.push({
      label: FIELD_LABEL[key] ?? key,
      from,
      restoredTo: to,
    });
  }

  if (current.accountId !== snapshot.accountId) {
    updatedItem.accountId = snapshot.accountId;
    pushField("accountId", current.accountId, snapshot.accountId);
  }
  if (current.amountCents !== snapshot.amountCents) {
    updatedItem.amountCents = snapshot.amountCents;
    pushField(
      "amountCents",
      centsDisplay(current.amountCents),
      centsDisplay(snapshot.amountCents),
    );
  }
  if (current.status !== snapshot.status) {
    updatedItem.status = snapshot.status;
    pushField("status", current.status, snapshot.status);
  }
  if (new Date(current.issuedAt).getTime() !== fromDate.getTime()) {
    updatedItem.issuedAt = fromDate.toISOString();
    pushField("issuedAt", current.issuedAt.slice(0, 10), snapshot.issuedAt);
  }
  if (new Date(current.dueAt).getTime() !== toDate.getTime()) {
    updatedItem.dueAt = toDate.toISOString();
    pushField("dueAt", current.dueAt.slice(0, 10), snapshot.dueAt);
  }
  if (current.description !== snapshot.description) {
    updatedItem.description = snapshot.description;
    pushField("description", current.description, snapshot.description);
  }

  if (updatedItem.accountId !== undefined) {
    const account = await ds.accounts.getById(snapshot.accountId);
    if (!account) throw new UndoAccountMissingError();
  }

  updatedItem.GSI1SK = `UPDATED#${inverseIso(restoredAt)}#NUM#${current.invoiceNumber}`;
  updatedItem.GSI3SK = `UPDATED#${inverseIso(restoredAt)}#NUM#${current.invoiceNumber}`;

  try {
    if (ds.source === "dynamo") {
      await runTransaction([
        {
          Put: {
            Item: updatedItem as ActionLogItem & Record<string, unknown>,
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
      await ds.invoices.updateById(current.id, current.version, updatedItem);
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
    operation: "UPDATE",
    restoredFields,
    restoredVersion: newVersion,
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
