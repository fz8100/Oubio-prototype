import {
  ConditionalCheckFailedException,
  TransactionCanceledException,
} from "@aws-sdk/client-dynamodb";
import { getAppNow, utcMidnightFromDateOnly } from "@/lib/dates";
import { runTransaction, TransactionConflictError } from "@/lib/dynamo/transactions";
import { isConditionalCheckFailed, toAppError } from "@/lib/dynamo/errors";
import type { DataSource } from "@/lib/data-source";
import { ActionLogRepository } from "@/lib/dynamo/repositories/action-logs";
import { SNAPSHOT_SCHEMA_VERSION } from "@/lib/snapshots/schema";
import { newId } from "@/lib/dynamo/ids";
import type { InvoiceStatus } from "@/lib/dynamo/entities";

export type { InvoiceStatus };

export interface InvoiceUpdateChanges {
  status?: InvoiceStatus;
  amountCents?: number;
  dueAt?: string;
  description?: string;
}

export interface InvoiceUpdateInput {
  command: string;
  invoiceNumber: string;
  changes: InvoiceUpdateChanges;
}

export interface InvoiceUpdateResult {
  invoice: {
    id: string;
    invoiceNumber: string;
    accountId: string;
    accountName: string;
    amountCents: number;
    status: InvoiceStatus;
    issuedAt: string;
    dueAt: string;
    description: string;
    version: number;
  };
  actionLogId: string;
  before: {
    status: InvoiceStatus;
    amountCents: number;
    dueAt: string;
    description: string;
    version: number;
  };
  noChange: boolean;
}

export class InvoiceNotFoundError extends Error {
  constructor(public readonly invoiceNumber: string) {
    super(`Invoice ${invoiceNumber} not found`);
    this.name = "InvoiceNotFoundError";
  }
}

export class InvoiceUpdateConflictError extends Error {
  constructor() {
    super("The invoice changed before the action completed");
    this.name = "InvoiceUpdateConflictError";
  }
}

export class InvoiceNoChangeError extends Error {
  constructor() {
    super("No changes to apply");
    this.name = "InvoiceNoChangeError";
  }
}

const UPDATE_MUTABLE_FIELDS: ReadonlyArray<keyof InvoiceUpdateChanges> = [
  "status",
  "amountCents",
  "dueAt",
  "description",
];

export function hasInvoiceChanges(
  changes: InvoiceUpdateChanges,
): changes is InvoiceUpdateChanges & { status: InvoiceStatus } {
  return UPDATE_MUTABLE_FIELDS.some((field) => changes[field] !== undefined);
}

export async function updateInvoiceWithLog(
  ds: DataSource,
  input: InvoiceUpdateInput,
): Promise<InvoiceUpdateResult> {
  if (!hasInvoiceChanges(input.changes)) {
    throw new InvoiceNoChangeError();
  }

  const current = await ds.invoices.findByNumber(input.invoiceNumber);
  if (!current) {
    throw new InvoiceNotFoundError(input.invoiceNumber);
  }
  const account = await ds.accounts.getById(current.accountId);
  if (!account) {
    throw new InvoiceNotFoundError(input.invoiceNumber);
  }

  const beforeSnapshot = {
    status: current.status as InvoiceStatus,
    amountCents: current.amountCents,
    dueAt: current.dueAt,
    description: current.description,
    version: current.version,
  };

  const noChange =
    input.changes.status !== undefined &&
    input.changes.status === beforeSnapshot.status &&
    input.changes.amountCents === undefined &&
    input.changes.dueAt === undefined &&
    input.changes.description === undefined;

  if (noChange) {
    const beforeState = serializeSnapshot({
      invoiceNumber: current.invoiceNumber,
      accountId: current.accountId,
      amountCents: current.amountCents,
      status: current.status as InvoiceStatus,
      description: current.description,
      issuedAt: current.issuedAt,
      dueAt: current.dueAt,
    });
    const log = ActionLogRepository.toItem({
      id: newId(),
      command: input.command,
      actionType: "UPDATE_INVOICE",
      entityTypeValue: "Invoice",
      targetId: current.id,
      entityLabel: current.invoiceNumber,
      beforeState,
      afterState: beforeState,
      versionAtExecution: current.version,
      status: "EXECUTED",
      undoAvailable: false,
      failureReason: null,
      createdAt: getAppNow(),
      revertedAt: null,
    });
    await ds.actionLogs.create(log);
    return {
      invoice: {
        id: current.id,
        invoiceNumber: current.invoiceNumber,
        accountId: current.accountId,
        accountName: account.name,
        amountCents: current.amountCents,
        status: current.status as InvoiceStatus,
        issuedAt: current.issuedAt,
        dueAt: current.dueAt,
        description: current.description,
        version: current.version,
      },
      actionLogId: log.id,
      before: beforeSnapshot,
      noChange: true,
    };
  }

  const nextVersion = current.version + 1;
  const now = getAppNow();
  const nextStatus = input.changes.status ?? beforeSnapshot.status;
  const nextAmount = input.changes.amountCents ?? beforeSnapshot.amountCents;
  const nextDescription = input.changes.description ?? beforeSnapshot.description;
  const nextDueAtIso = input.changes.dueAt
    ? utcMidnightFromDateOnly(input.changes.dueAt).toISOString()
    : current.dueAt;

  const updatedItem = {
    ...current,
    amountCents: nextAmount,
    status: nextStatus,
    description: nextDescription,
    dueAt: nextDueAtIso,
    version: nextVersion,
    updatedAt: now.toISOString(),
    GSI1SK: `UPDATED#${now.toISOString().replace(/[T:]/g, "-").replace(/\./g, "-")}#NUM#${current.invoiceNumber}`,
    GSI3SK: `UPDATED#${now.toISOString().replace(/[T:]/g, "-").replace(/\./g, "-")}#NUM#${current.invoiceNumber}`,
  };

  const beforeState = serializeSnapshot({
    invoiceNumber: current.invoiceNumber,
    accountId: current.accountId,
    amountCents: current.amountCents,
    status: current.status as InvoiceStatus,
    description: current.description,
    issuedAt: current.issuedAt,
    dueAt: current.dueAt,
  });
  const afterState = serializeSnapshot({
    invoiceNumber: current.invoiceNumber,
    accountId: current.accountId,
    amountCents: nextAmount,
    status: nextStatus,
    description: nextDescription,
    issuedAt: current.issuedAt,
    dueAt: nextDueAtIso,
  });

  const log = ActionLogRepository.toItem({
    id: newId(),
    command: input.command,
    actionType: "UPDATE_INVOICE",
    entityTypeValue: "Invoice",
    targetId: current.id,
    entityLabel: current.invoiceNumber,
    beforeState,
    afterState,
    versionAtExecution: nextVersion,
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
          Put: {
            Item: updatedItem,
            ConditionExpression: "attribute_exists(PK) AND #v = :expectedVersion",
            ExpressionAttributeNames: { "#v": "version" },
            ExpressionAttributeValues: { ":expectedVersion": current.version },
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
      await ds.invoices.updateById(current.id, current.version, input.changes);
      await ds.actionLogs.create(log);
    }
  } catch (error) {
    if (isUpdateConflict(error)) {
      throw new InvoiceUpdateConflictError();
    }
    throw toAppError(error);
  }

  return {
    invoice: {
      id: current.id,
      invoiceNumber: current.invoiceNumber,
      accountId: current.accountId,
      accountName: account.name,
      amountCents: nextAmount,
      status: nextStatus,
      issuedAt: current.issuedAt,
      dueAt: nextDueAtIso,
      description: nextDescription,
      version: nextVersion,
    },
    actionLogId: log.id,
    before: beforeSnapshot,
    noChange: false,
  };
}

function isUpdateConflict(error: unknown): boolean {
  if (error instanceof TransactionConflictError) return true;
  if (error instanceof TransactionCanceledException) {
    const reasons = error.CancellationReasons ?? [];
    return reasons.some((reason) => reason.Code === "ConditionalCheckFailed");
  }
  if (error instanceof ConditionalCheckFailedException) return true;
  return isConditionalCheckFailed(error);
}

function serializeSnapshot(payload: {
  invoiceNumber: string;
  accountId: string;
  amountCents: number;
  status: InvoiceStatus;
  description: string;
  issuedAt: string;
  dueAt: string;
}): string {
  return JSON.stringify({
    schemaVersion: SNAPSHOT_SCHEMA_VERSION,
    invoiceNumber: payload.invoiceNumber,
    accountId: payload.accountId,
    amountCents: payload.amountCents,
    status: payload.status,
    description: payload.description,
    issuedAt: payload.issuedAt.slice(0, 10),
    dueAt: payload.dueAt.slice(0, 10),
  });
}
