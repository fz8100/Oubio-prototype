import { newId } from "@/lib/dynamo/ids";
import { getAppNow } from "@/lib/dates";
import { PendingActionRepository } from "@/lib/dynamo/repositories/pending-actions";
import { SNAPSHOT_SCHEMA_VERSION } from "@/lib/snapshots/schema";
import {
  deletePayloadSchema,
  hashPayload,
  validateDeletePayload,
  type DeletePayload,
} from "@/lib/services/delete-hash";
import type { DataSource } from "@/lib/data-source";
import type { InvoiceRow } from "@/lib/queries/invoices";
import {
  DeletePendingAlreadyUsedError,
  DeletePendingCancelledError,
  DeletePendingExpiredError,
  formatDueAtForReceipt,
  pendingActionExpiryDate,
  type PendingActionLike,
} from "@/lib/services/delete-invoice-errors";

export type { DeletePayload } from "@/lib/services/delete-hash";
export { stableJsonStringify, hashPayload } from "@/lib/services/delete-hash";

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
    dueAt: formatDueAtForReceipt(invoice.dueAt),
    expectedVersion: invoice.version,
  };

  const validatedPayload = deletePayloadSchema.parse(payload);
  const payloadHash = hashPayload(validatedPayload);
  const expires = pendingActionExpiryDate();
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

export function validatePendingForExecution(
  pendingAction: PendingActionLike,
): DeletePayload {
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
