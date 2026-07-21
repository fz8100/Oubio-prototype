import type { DataSource } from "@/lib/data-source";
import { utcMidnightFromDateOnly } from "@/lib/dates";
import {
  UndoNotEligibleError,
  UndoAccountMissingError,
  type UndoResult,
  parseSnapshot,
  validateEligible,
  centsDisplay,
} from "@/lib/services/invoice-undo";
import { getAppNow } from "@/lib/dates";
import { InvoiceRepository } from "@/lib/dynamo/repositories/invoices";
import { runTransaction } from "@/lib/dynamo/transactions";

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

export interface RestoreDeletedInvoiceOptions {
  actionLogId: string;
}

export async function restoreDeletedInvoice(
  ds: DataSource,
  options: RestoreDeletedInvoiceOptions,
): Promise<UndoResult> {
  const log = await ds.actionLogs.getById(options.actionLogId);
  if (!log) throw new UndoNotEligibleError("Action log not found");
  validateEligible(log);
  if (log.actionType !== "DELETE_INVOICE")
    throw new UndoNotEligibleError("Not a delete action");
  const snapshot = parseSnapshot(log.beforeState);

  const existingById = await ds.invoices.getById(log.targetId);
  if (existingById) throw new UndoNotEligibleError("Record with same ID already exists");
  const existingByNumber = await ds.invoices.findByNumber(snapshot.invoiceNumber ?? "");
  if (existingByNumber)
    throw new UndoNotEligibleError("Invoice with same number already exists");

  const account = await ds.accounts.getById(snapshot.accountId);
  if (!account) throw new UndoAccountMissingError();

  const restoredVersion = (log.versionAtExecution ?? 0) + 1;
  const now = getAppNow();
  const nowIso = now.toISOString();
  const restoredItem = InvoiceRepository.toItem({
    id: log.targetId,
    invoiceNumber: snapshot.invoiceNumber ?? log.entityLabel,
    accountId: snapshot.accountId,
    amountCents: snapshot.amountCents,
    status: snapshot.status,
    issuedAt: utcMidnightFromDateOnly(snapshot.issuedAt),
    dueAt: utcMidnightFromDateOnly(snapshot.dueAt),
    description: snapshot.description,
    version: restoredVersion,
    createdAt: now,
    updatedAt: now,
  });

  if (ds.source === "dynamo") {
    await runTransaction([
      {
        Put: {
          Item: restoredItem,
          ConditionExpression: "attribute_not_exists(PK)",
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
            ":revertedAt": nowIso,
          },
        },
      },
    ]);
  } else {
    await ds.invoices.create(restoredItem);
    await ds.actionLogs.markReverted(log.id, now);
  }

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
    restoredAt: nowIso,
  };
}
