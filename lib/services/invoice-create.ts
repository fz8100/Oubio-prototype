import {
  ConditionalCheckFailedException,
  TransactionCanceledException,
} from "@aws-sdk/client-dynamodb";
import { newId } from "@/lib/dynamo/ids";
import { getAppNow, utcMidnightFromDateOnly } from "@/lib/dates";
import { runTransaction, TransactionConflictError } from "@/lib/dynamo/transactions";
import type { DataSource } from "@/lib/data-source";
import { InvoiceRepository } from "@/lib/dynamo/repositories/invoices";
import { ActionLogRepository } from "@/lib/dynamo/repositories/action-logs";
import type { InvoiceStatus } from "@/lib/dynamo/entities";
import { SNAPSHOT_SCHEMA_VERSION } from "@/lib/snapshots/schema";
import { getNextInvoiceNumber } from "@/lib/services/invoice-numbering";
import { isConditionalCheckFailed, toAppError } from "@/lib/dynamo/errors";

export interface CreateInvoiceInput {
  command: string;
  accountId: string;
  amountCents: number;
  status: InvoiceStatus;
  issuedAt: string;
  dueAt: string;
  description: string;
}

export interface CreateInvoiceResult {
  invoice: {
    id: string;
    invoiceNumber: string;
    accountId: string;
    amountCents: number;
    status: string;
    issuedAt: string;
    dueAt: string;
    description: string;
    version: number;
    createdAt: string;
    updatedAt: string;
  };
  actionLogId: string;
}

export type InvoiceNumberAllocator = (ds: DataSource) => Promise<string>;

export class InvoiceNumberCollisionError extends Error {
  constructor() {
    super("Could not allocate a unique invoice number after retry");
    this.name = "InvoiceNumberCollisionError";
  }
}

export class InvoiceNumberTakenError extends Error {
  constructor(public readonly invoiceNumber: string) {
    super(`Invoice number ${invoiceNumber} is already in use`);
    this.name = "InvoiceNumberTakenError";
  }
}

const MAX_NUMBER_RETRIES = 1;

export interface CreateInvoiceOptions {
  allocateNumber?: InvoiceNumberAllocator;
}

export async function createInvoiceWithLog(
  ds: DataSource,
  input: CreateInvoiceInput,
  options: CreateInvoiceOptions = {},
): Promise<CreateInvoiceResult> {
  const allocate = options.allocateNumber ?? getNextInvoiceNumber;
  return createWithNumberRetry(ds, input, allocate);
}

async function createWithNumberRetry(
  ds: DataSource,
  input: CreateInvoiceInput,
  allocate: InvoiceNumberAllocator,
): Promise<CreateInvoiceResult> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= MAX_NUMBER_RETRIES; attempt += 1) {
    const invoiceNumber = await allocate(ds);
    try {
      return await runCreateTransaction(ds, input, invoiceNumber);
    } catch (error) {
      const isCollision = isInvoiceNumberCollision(error);
      if (!isCollision) {
        throw toAppError(error);
      }
      lastError = error;
      if (attempt >= MAX_NUMBER_RETRIES) {
        throw new InvoiceNumberCollisionError();
      }
    }
  }
  throw lastError instanceof Error ? lastError : new InvoiceNumberCollisionError();
}

function isInvoiceNumberCollision(error: unknown): boolean {
  if (error instanceof TransactionConflictError) {
    return true;
  }
  if (error instanceof TransactionCanceledException) {
    const reasons = error.CancellationReasons ?? [];
    return reasons.some((reason) => reason.Code === "ConditionalCheckFailed");
  }
  if (error instanceof ConditionalCheckFailedException) return true;
  if (error instanceof InvoiceNumberTakenError) return true;
  return isConditionalCheckFailed(error);
}

async function runCreateTransaction(
  ds: DataSource,
  input: CreateInvoiceInput,
  invoiceNumber: string,
): Promise<CreateInvoiceResult> {
  const issuedAt = utcMidnightFromDateOnly(input.issuedAt);
  const dueAt = utcMidnightFromDateOnly(input.dueAt);

  if (dueAt.getTime() < issuedAt.getTime()) {
    throw new Error("Due date must be on or after the issue date");
  }

  const account = await ds.accounts.getById(input.accountId);
  if (!account) {
    throw new Error("Selected account does not exist");
  }

  const existing = await ds.invoices.findByNumber(invoiceNumber);
  if (existing) {
    throw new InvoiceNumberTakenError(invoiceNumber);
  }

  const now = getAppNow();
  const invoiceId = newId();
  const actionLogId = newId();

  const invoice = InvoiceRepository.toItem({
    id: invoiceId,
    invoiceNumber,
    accountId: input.accountId,
    amountCents: input.amountCents,
    status: input.status,
    issuedAt,
    dueAt,
    description: input.description,
    version: 1,
    createdAt: now,
    updatedAt: now,
  });

  const afterState = serializeInvoiceSnapshot(invoice);
  const actionLog = ActionLogRepository.toItem({
    id: actionLogId,
    command: input.command,
    actionType: "CREATE_INVOICE",
    entityTypeValue: "Invoice",
    targetId: invoiceId,
    entityLabel: invoiceNumber,
    beforeState: null,
    afterState,
    versionAtExecution: 1,
    status: "EXECUTED",
    undoAvailable: true,
    failureReason: null,
    createdAt: now,
    revertedAt: null,
  });

  // Use DynamoDB transaction when on the real source, otherwise sequential writes
  if (ds.source === "dynamo") {
    await runTransaction([
      {
        Put: {
          Item: invoice,
          ConditionExpression: "attribute_not_exists(PK)",
        },
      },
      {
        Put: {
          Item: actionLog,
          ConditionExpression: "attribute_not_exists(PK)",
        },
      },
    ]);
  } else {
    await ds.invoices.create(invoice);
    await ds.actionLogs.create(actionLog);
  }

  return {
    invoice: {
      id: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      accountId: invoice.accountId,
      amountCents: invoice.amountCents,
      status: invoice.status,
      issuedAt: invoice.issuedAt,
      dueAt: invoice.dueAt,
      description: invoice.description,
      version: invoice.version,
      createdAt: invoice.createdAt,
      updatedAt: invoice.updatedAt,
    },
    actionLogId: actionLog.id,
  };
}

function serializeInvoiceSnapshot(invoice: {
  invoiceNumber: string;
  accountId: string;
  amountCents: number;
  status: string;
  issuedAt: string;
  dueAt: string;
  description: string;
  version: number;
}): string {
  const payload = {
    schemaVersion: SNAPSHOT_SCHEMA_VERSION,
    invoiceNumber: invoice.invoiceNumber,
    accountId: invoice.accountId,
    amountCents: invoice.amountCents,
    status: invoice.status,
    issuedAt: invoice.issuedAt.slice(0, 10),
    dueAt: invoice.dueAt.slice(0, 10),
    description: invoice.description,
    version: invoice.version,
  };
  return JSON.stringify(payload);
}
