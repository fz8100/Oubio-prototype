import type { PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "@/lib/db";
import { SNAPSHOT_SCHEMA_VERSION } from "@/lib/snapshots/schema";
import { serializeDateOnly, getAppNow } from "@/lib/dates";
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

export type { DeletePayload } from "@/lib/services/delete-hash";
export { stableJsonStringify, hashPayload } from "@/lib/services/delete-hash";

// ── PendingAction expiry ──

const PENDING_ACTION_EXPIRY_MINUTES = 5;

function expiryDate(): Date {
  const now = getAppNow();
  return new Date(now.getTime() + PENDING_ACTION_EXPIRY_MINUTES * 60 * 1000);
}

function formatDueAt(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

// ── Errors ──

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

// ── Prepare delete ──

export interface PrepareDeleteInvoiceOptions {
  command: string;
  invoice: InvoiceRow;
  prisma?: PrismaClient;
}

export interface PreparedDelete {
  pendingActionId: string;
  expiresAt: string;
  payload: DeletePayload;
}

export async function prepareDeleteInvoice(
  options: PrepareDeleteInvoiceOptions,
): Promise<PreparedDelete> {
  const client = options.prisma ?? defaultPrisma;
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

  const pendingAction = await client.pendingAction.create({
    data: {
      command,
      actionType: "DELETE_INVOICE",
      entityType: "Invoice",
      targetId: invoice.id,
      entityLabel: invoice.invoiceNumber,
      expectedVersion: invoice.version,
      resolvedPayload: JSON.stringify(validatedPayload),
      payloadHash,
      payloadSchemaVersion: SNAPSHOT_SCHEMA_VERSION,
      status: "PENDING",
      expiresAt: expires,
    },
  });

  return {
    pendingActionId: pendingAction.id,
    expiresAt: expires.toISOString(),
    payload: validatedPayload,
  };
}

// ── Validate pending action ──

export function validatePendingForExecution(pendingAction: {
  id: string;
  status: string;
  expiresAt: Date;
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
  if (now > pendingAction.expiresAt) {
    throw new DeletePendingExpiredError();
  }

  return validateDeletePayload(pendingAction);
}

// ── Execute delete (transaction) ──

export interface ExecuteDeleteInvoiceOptions {
  pendingActionId: string;
  prisma?: PrismaClient;
}

export interface DeleteReceiptData {
  actionLogId: string;
  entityLabel: string;
  summaryFields: Array<{ label: string; value: string }>;
  undoAvailable: boolean;
  deletedAt: string;
}

export async function executeDeleteInvoice(
  options: ExecuteDeleteInvoiceOptions,
): Promise<DeleteReceiptData> {
  const client = options.prisma ?? defaultPrisma;

  return client.$transaction(async (tx) => {
    const pending = await tx.pendingAction.findUnique({
      where: { id: options.pendingActionId },
    });
    if (!pending) {
      throw new AppError("NOT_FOUND", "Pending action not found.");
    }

    const payload = validatePendingForExecution(pending);

    const invoice = await tx.invoice.findUnique({
      where: { id: payload.targetId },
      include: { account: { select: { id: true, name: true } } },
    });
    if (!invoice) {
      throw new DeleteTargetNotFoundError();
    }

    if (invoice.version !== pending.expectedVersion) {
      await tx.pendingAction.update({
        where: { id: pending.id },
        data: { status: "CANCELLED" },
      });
      throw new DeletePendingVersionChangedError();
    }

    const claimResult = await tx.pendingAction.updateMany({
      where: { id: pending.id, status: "PENDING" },
      data: { status: "EXECUTED", executedAt: new Date() },
    });
    if (claimResult.count !== 1) {
      throw new DeletePendingAlreadyUsedError();
    }

    const beforeSnapshot: InvoiceSnapshot = {
      schemaVersion: SNAPSHOT_SCHEMA_VERSION,
      invoiceNumber: invoice.invoiceNumber,
      accountId: invoice.accountId,
      amountCents: invoice.amountCents,
      status: invoice.status as InvoiceSnapshot["status"],
      description: invoice.description,
      issuedAt: serializeDateOnly(invoice.issuedAt),
      dueAt: serializeDateOnly(invoice.dueAt),
    };

    await tx.invoice.delete({ where: { id: invoice.id } });

    const now = new Date();
    const log = await tx.actionLog.create({
      data: {
        command: pending.command,
        actionType: "DELETE_INVOICE",
        entityType: "Invoice",
        targetId: invoice.id,
        entityLabel: invoice.invoiceNumber,
        beforeState: JSON.stringify(beforeSnapshot),
        afterState: null,
        versionAtExecution: invoice.version,
        status: "EXECUTED",
        undoAvailable: true,
        createdAt: now,
      },
    });

    return {
      actionLogId: log.id,
      entityLabel: invoice.invoiceNumber,
      summaryFields: [
        { label: "Invoice #", value: invoice.invoiceNumber },
        { label: "Account", value: invoice.account.name },
        { label: "Amount", value: centsDisplay(invoice.amountCents) },
        { label: "Status", value: invoice.status },
        { label: "Due", value: formatDueAt(invoice.dueAt) },
      ],
      undoAvailable: true,
      deletedAt: now.toISOString(),
    };
  });
}

// ── Cancel pending action ──

export async function cancelPendingAction(
  pendingActionId: string,
  prisma?: PrismaClient,
): Promise<void> {
  const client = prisma ?? defaultPrisma;

  return client.$transaction(async (tx) => {
    const pending = await tx.pendingAction.findUnique({
      where: { id: pendingActionId },
    });
    if (!pending) {
      throw new AppError("NOT_FOUND", "Pending action not found.");
    }

    if (pending.status !== "PENDING") {
      throw new DeletePendingAlreadyUsedError();
    }

    const now = getAppNow();
    if (now > pending.expiresAt) {
      await tx.pendingAction.update({
        where: { id: pending.id },
        data: { status: "EXPIRED" },
      });
      throw new DeletePendingExpiredError();
    }

    await tx.pendingAction.update({
      where: { id: pending.id },
      data: { status: "CANCELLED" },
    });
  });
}
