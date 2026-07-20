import { Prisma, type PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "@/lib/db";
import { invoiceSnapshotSchema } from "@/lib/snapshots/schema";
import { utcMidnightFromDateOnly, serializeDateOnly } from "@/lib/dates";
import type { InvoiceSnapshot } from "@/lib/snapshots/schema";

// ── Types ──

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

// ── Errors ──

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

// ── Helpers ──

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

// ── undo_last ──

export interface UndoLastOptions {
  entityType?: string;
  actionType?: string;
  prisma?: PrismaClient;
}

export async function undoLast(
  options: UndoLastOptions = {},
): Promise<UndoLastResult | null> {
  const client = options.prisma ?? defaultPrisma;
  const where: Record<string, unknown> = {
    status: "EXECUTED",
    undoAvailable: true,
  };
  if (options.entityType) where.entityType = options.entityType;
  if (options.actionType) where.actionType = options.actionType;

  const log = await client.actionLog.findFirst({
    where: where as Prisma.ActionLogWhereInput,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  if (!log) return null;
  return { actionLogId: log.id, entityType: log.entityType, actionType: log.actionType };
}

// ── Validation ──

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

// ── Update undo ──

export interface UndoInvoiceUpdateOptions {
  actionLogId: string;
  prisma?: PrismaClient;
}

export async function undoInvoiceUpdate(
  options: UndoInvoiceUpdateOptions,
): Promise<UndoResult> {
  const client = options.prisma ?? defaultPrisma;
  return client.$transaction(async (tx) => {
    const log = await tx.actionLog.findUnique({
      where: { id: options.actionLogId },
    });
    if (!log) throw new UndoNotEligibleError("Action log not found");
    validateEligible(log);

    const snapshot = parseSnapshot(log.beforeState);

    const current = await tx.invoice.findUnique({
      where: { id: log.targetId },
      include: { account: { select: { id: true, name: true } } },
    });
    if (!current) throw new UndoInvoiceMissingError();

    if (current.version !== log.versionAtExecution) throw new UndoConcurrentChangeError();

    // Build restore data (mutable fields only)
    const restoredFields: UndoResult["restoredFields"] = [];
    const data: Record<string, unknown> = {};
    const fromDate = utcMidnightFromDateOnly(snapshot.issuedAt);
    const toDate = utcMidnightFromDateOnly(snapshot.dueAt);

    function pushField(key: string, from: string, to: string) {
      restoredFields.push({
        label: FIELD_LABEL[key] ?? key,
        from,
        restoredTo: to,
      });
    }

    if (current.accountId !== snapshot.accountId) {
      data.accountId = snapshot.accountId;
      pushField("accountId", current.accountId, snapshot.accountId);
    }
    if (current.amountCents !== snapshot.amountCents) {
      data.amountCents = snapshot.amountCents;
      pushField(
        "amountCents",
        centsDisplay(current.amountCents),
        centsDisplay(snapshot.amountCents),
      );
    }
    if (current.status !== snapshot.status) {
      data.status = snapshot.status;
      pushField("status", current.status, snapshot.status);
    }
    if (current.issuedAt.getTime() !== fromDate.getTime()) {
      data.issuedAt = fromDate;
      pushField("issuedAt", serializeDateOnly(current.issuedAt), snapshot.issuedAt);
    }
    if (current.dueAt.getTime() !== toDate.getTime()) {
      data.dueAt = toDate;
      pushField("dueAt", serializeDateOnly(current.dueAt), snapshot.dueAt);
    }
    if (current.description !== snapshot.description) {
      data.description = snapshot.description;
      pushField("description", current.description, snapshot.description);
    }

    // Verify account still exists when restoring accountId
    if (data.accountId !== undefined) {
      const account = await tx.account.findUnique({
        where: { id: snapshot.accountId },
      });
      if (!account) throw new UndoAccountMissingError();
    }

    data.version = current.version + 1;
    const result = await tx.invoice.updateMany({
      where: { id: current.id, version: current.version },
      data,
    });
    if (result.count !== 1) throw new UndoConcurrentChangeError();

    const now = new Date();
    await tx.actionLog.update({
      where: { id: log.id },
      data: { status: "REVERTED", revertedAt: now },
    });

    return {
      actionLogId: log.id,
      entityId: current.id,
      entityType: "Invoice",
      entityLabel: current.invoiceNumber,
      operation: "UPDATE",
      restoredFields,
      restoredVersion: current.version + 1,
      restoredAt: now.toISOString(),
    };
  });
}

// ── Create undo ──

export interface UndoInvoiceCreateOptions {
  actionLogId: string;
  prisma?: PrismaClient;
}

export async function undoInvoiceCreate(
  options: UndoInvoiceCreateOptions,
): Promise<UndoResult> {
  const client = options.prisma ?? defaultPrisma;
  return client.$transaction(async (tx) => {
    const log = await tx.actionLog.findUnique({
      where: { id: options.actionLogId },
    });
    if (!log) throw new UndoNotEligibleError("Action log not found");
    validateEligible(log);
    if (log.actionType !== "CREATE_INVOICE")
      throw new UndoNotEligibleError("Not a create action");

    const current = await tx.invoice.findUnique({
      where: { id: log.targetId },
    });
    if (!current) throw new UndoInvoiceMissingError();
    if (current.version !== log.versionAtExecution) throw new UndoConcurrentChangeError();

    await tx.invoice.delete({ where: { id: current.id } });

    const now = new Date();
    await tx.actionLog.update({
      where: { id: log.id },
      data: { status: "REVERTED", revertedAt: now },
    });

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
      restoredAt: now.toISOString(),
    };
  });
}
