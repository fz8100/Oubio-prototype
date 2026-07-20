import type { PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "@/lib/db";
import { invoiceSnapshotSchema, type InvoiceSnapshot } from "@/lib/snapshots/schema";
import {
  UndoNotEligibleError,
  UndoInvoiceMissingError,
  UndoSnapshotMalformedError,
  validateEligible,
  centsDisplay,
} from "@/lib/services/invoice-undo";
import type {
  BlockedUndoData,
  ComparisonRow,
  ChangedField,
} from "@/lib/services/invoice-undo";

// ── Types ──

export type {
  BlockedUndoData,
  ComparisonRow,
  ChangedField,
} from "@/lib/services/invoice-undo";

export interface BlockUndoOptions {
  actionLogId: string;
  prisma?: PrismaClient;
}

// ── Helpers ──

function parseSnapshotPermissive(raw: string | null): InvoiceSnapshot {
  if (!raw) throw new UndoSnapshotMalformedError();
  try {
    const parsed = invoiceSnapshotSchema.passthrough().safeParse(JSON.parse(raw));
    if (!parsed.success) throw new UndoSnapshotMalformedError();
    return parsed.data;
  } catch {
    throw new UndoSnapshotMalformedError();
  }
}

function serializeDateOnly(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function snapshotToComparisonRows(
  snapshot: InvoiceSnapshot,
  invoiceNumber: string,
): ComparisonRow[] {
  return [
    { label: "Invoice #", value: invoiceNumber },
    { label: "Status", value: snapshot.status },
    { label: "Amount", value: centsDisplay(snapshot.amountCents) },
    { label: "Due date", value: snapshot.dueAt },
    { label: "Description", value: snapshot.description },
  ];
}

function invoiceToComparisonRows(invoice: {
  invoiceNumber: string;
  status: string;
  amountCents: number;
  dueAt: Date;
  description: string;
}): ComparisonRow[] {
  return [
    { label: "Invoice #", value: invoice.invoiceNumber },
    { label: "Status", value: invoice.status },
    { label: "Amount", value: centsDisplay(invoice.amountCents) },
    { label: "Due date", value: serializeDateOnly(invoice.dueAt) },
    { label: "Description", value: invoice.description },
  ];
}

function detectChangedFields(
  afterSnapshot: InvoiceSnapshot,
  current: { status: string; amountCents: number; dueAt: Date; description: string },
): ChangedField[] {
  const changes: ChangedField[] = [];
  if (afterSnapshot.status !== current.status) {
    changes.push({
      field: "Status",
      oubioValue: afterSnapshot.status,
      currentValue: current.status,
    });
  }
  if (afterSnapshot.amountCents !== current.amountCents) {
    changes.push({
      field: "Amount",
      oubioValue: centsDisplay(afterSnapshot.amountCents),
      currentValue: centsDisplay(current.amountCents),
    });
  }
  if (afterSnapshot.dueAt !== serializeDateOnly(current.dueAt)) {
    changes.push({
      field: "Due date",
      oubioValue: afterSnapshot.dueAt,
      currentValue: serializeDateOnly(current.dueAt),
    });
  }
  if (afterSnapshot.description !== current.description) {
    changes.push({
      field: "Description",
      oubioValue: afterSnapshot.description,
      currentValue: current.description,
    });
  }
  return changes;
}

// ── Blocked undo functions ──

export async function blockUndoInvoiceUpdate(
  options: BlockUndoOptions,
): Promise<BlockedUndoData> {
  const client = options.prisma ?? defaultPrisma;
  return client.$transaction(async (tx) => {
    const log = await tx.actionLog.findUnique({
      where: { id: options.actionLogId },
    });
    if (!log) throw new UndoNotEligibleError("Action log not found");
    validateEligible(log);

    const snapshot = parseSnapshotPermissive(log.beforeState);

    const current = await tx.invoice.findUnique({
      where: { id: log.targetId },
    });
    if (!current) throw new UndoInvoiceMissingError();

    const afterSnapshot = log.afterState ? parseSnapshotPermissive(log.afterState) : null;

    // Mark log as REVERT_BLOCKED, no entity mutation
    await tx.actionLog.update({
      where: { id: log.id },
      data: { status: "REVERT_BLOCKED", undoAvailable: false },
    });

    const beforeOubio = snapshotToComparisonRows(snapshot, log.entityLabel);
    const afterOubio = afterSnapshot
      ? snapshotToComparisonRows(afterSnapshot, log.entityLabel)
      : beforeOubio;
    const currentRecord = invoiceToComparisonRows(current);

    const changedAfterAction = afterSnapshot
      ? detectChangedFields(afterSnapshot, current)
      : [];

    return {
      actionLogId: log.id,
      entityType: "Invoice",
      entityLabel: log.entityLabel,
      actionTimestamp: log.createdAt.toISOString(),
      expectedVersion: log.versionAtExecution ?? 0,
      currentVersion: current.version,
      comparison: { beforeOubio, afterOubio, currentRecord },
      changedAfterAction,
    };
  });
}

export async function blockUndoInvoiceCreate(
  options: BlockUndoOptions,
): Promise<BlockedUndoData> {
  const client = options.prisma ?? defaultPrisma;
  return client.$transaction(async (tx) => {
    const log = await tx.actionLog.findUnique({
      where: { id: options.actionLogId },
    });
    if (!log) throw new UndoNotEligibleError("Action log not found");
    validateEligible(log);
    if (log.actionType !== "CREATE_INVOICE")
      throw new UndoNotEligibleError("Not a create action");

    const snapshot = parseSnapshotPermissive(log.afterState ?? log.beforeState);

    const current = await tx.invoice.findUnique({
      where: { id: log.targetId },
    });
    if (!current) throw new UndoInvoiceMissingError();

    await tx.actionLog.update({
      where: { id: log.id },
      data: { status: "REVERT_BLOCKED", undoAvailable: false },
    });

    const beforeOubio: ComparisonRow[] = [
      { label: "Invoice", value: "—" },
      { label: "Status", value: "—" },
      { label: "Amount", value: "—" },
    ];
    const afterOubio = snapshotToComparisonRows(snapshot, log.entityLabel);
    const currentRecord = invoiceToComparisonRows(current);

    const changedAfterAction = detectChangedFields(snapshot, current);

    return {
      actionLogId: log.id,
      entityType: "Invoice",
      entityLabel: log.entityLabel,
      actionTimestamp: log.createdAt.toISOString(),
      expectedVersion: log.versionAtExecution ?? 0,
      currentVersion: current.version,
      comparison: { beforeOubio, afterOubio, currentRecord },
      changedAfterAction,
    };
  });
}
