import type { PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "@/lib/db";
import { utcMidnightFromDateOnly } from "@/lib/dates";
import {
  UndoNotEligibleError,
  UndoAccountMissingError,
  type UndoResult,
  parseSnapshot,
  validateEligible,
  centsDisplay,
} from "@/lib/services/invoice-undo";

// ── Eligibility ──

export type DeleteRestoreEligibility =
  | "ELIGIBLE"
  | "RECORD_EXISTS"
  | "INVOICE_NUMBER_EXISTS"
  | "ACCOUNT_MISSING"
  | "NOT_ELIGIBLE"
  | "ALREADY_REVERTED";

export interface DeleteRestoreInput {
  actionLog: {
    id: string;
    actionType: string;
    entityType: string;
    targetId: string;
    status: string;
    undoAvailable: boolean;
    versionAtExecution: number | null;
  };
  existingInvoiceById: { id: string } | null;
  existingInvoiceByNumber: { id: string } | null;
  accountExists: boolean;
}

export function evaluateDeleteRestoreEligibility(
  input: DeleteRestoreInput,
): DeleteRestoreEligibility {
  const { actionLog } = input;

  if (actionLog.actionType !== "DELETE_INVOICE") return "NOT_ELIGIBLE";
  if (actionLog.entityType !== "Invoice") return "NOT_ELIGIBLE";
  if (actionLog.status === "REVERTED") return "ALREADY_REVERTED";
  if (actionLog.status !== "EXECUTED") return "NOT_ELIGIBLE";
  if (!actionLog.undoAvailable) return "NOT_ELIGIBLE";
  if (actionLog.versionAtExecution === null) return "NOT_ELIGIBLE";

  if (input.existingInvoiceById) return "RECORD_EXISTS";
  if (input.existingInvoiceByNumber) return "INVOICE_NUMBER_EXISTS";
  if (!input.accountExists) return "ACCOUNT_MISSING";

  return "ELIGIBLE";
}

export function isDeleteRestoreEligible(eligibility: DeleteRestoreEligibility): boolean {
  return eligibility === "ELIGIBLE";
}

// ── Restore ──

export interface RestoreDeletedInvoiceOptions {
  actionLogId: string;
  prisma?: PrismaClient;
}

export async function restoreDeletedInvoice(
  options: RestoreDeletedInvoiceOptions,
): Promise<UndoResult> {
  const client = options.prisma ?? defaultPrisma;
  return client.$transaction(async (tx) => {
    const log = await tx.actionLog.findUnique({
      where: { id: options.actionLogId },
    });
    if (!log) throw new UndoNotEligibleError("Action log not found");
    validateEligible(log);
    if (log.actionType !== "DELETE_INVOICE")
      throw new UndoNotEligibleError("Not a delete action");

    const snapshot = parseSnapshot(log.beforeState);

    const existingById = await tx.invoice.findUnique({
      where: { id: log.targetId },
    });
    if (existingById)
      throw new UndoNotEligibleError("Record with same ID already exists");

    const existingByNumber = await tx.invoice.findUnique({
      where: { invoiceNumber: snapshot.invoiceNumber ?? "" },
    });
    if (existingByNumber)
      throw new UndoNotEligibleError("Invoice with same number already exists");

    const account = await tx.account.findUnique({
      where: { id: snapshot.accountId },
    });
    if (!account) throw new UndoAccountMissingError();

    const restoredVersion = (log.versionAtExecution ?? 0) + 1;

    await tx.invoice.create({
      data: {
        id: log.targetId,
        invoiceNumber: snapshot.invoiceNumber ?? log.entityLabel,
        accountId: snapshot.accountId,
        amountCents: snapshot.amountCents,
        status: snapshot.status,
        issuedAt: utcMidnightFromDateOnly(snapshot.issuedAt),
        dueAt: utcMidnightFromDateOnly(snapshot.dueAt),
        description: snapshot.description,
        version: restoredVersion,
      },
    });

    const now = new Date();
    await tx.actionLog.update({
      where: { id: log.id },
      data: { status: "REVERTED", revertedAt: now },
    });

    return {
      actionLogId: log.id,
      entityId: log.targetId,
      entityType: "Invoice",
      entityLabel: snapshot.invoiceNumber ?? log.entityLabel,
      operation: "CREATE",
      restoredFields: [
        { label: "Status", from: "Deleted", restoredTo: snapshot.status },
        { label: "Amount", from: "—", restoredTo: centsDisplay(snapshot.amountCents) },
      ],
      restoredVersion,
      restoredAt: now.toISOString(),
    };
  });
}
