import type { DataSource } from "@/lib/data-source";
import type { CanvasDocument } from "@/lib/canvas/schema";
import {
  InvoiceNotFoundError,
  InvoiceUpdateConflictError,
  InvoiceNoChangeError,
  hasInvoiceChanges,
  updateInvoiceWithLog,
} from "@/lib/services/invoice-update";
import { createInvoiceWithLog } from "@/lib/services/invoice-create";
import { listAccounts } from "@/lib/queries/accounts";
import { handleDeleteInvoiceRun } from "@/lib/services/delete-run-handler";
import {
  composeInvoiceUpdateReceiptSurface,
  composeInvoiceCreateReceiptSurface,
  composeInvoiceCreateFormSurface,
  composeErrorSurface,
  composeRecordNotFoundSurface,
  composeConflictSurface,
  composeDatabaseFailureSurface,
} from "@/lib/canvas/composers";
import { formatDate, getAppNow, serializeDateOnly } from "@/lib/dates";
import type { InvoiceStatus } from "@/lib/dynamo/entities";

const WRITE_TOOL_NAMES = new Set([
  "propose_update_invoice",
  "propose_create_invoice",
  "propose_delete_invoice",
]);

export function isWriteTool(name: string): boolean {
  return WRITE_TOOL_NAMES.has(name);
}

export async function executeWriteTool(
  name: string,
  args: Record<string, unknown>,
  ds: DataSource,
): Promise<CanvasDocument> {
  switch (name) {
    case "propose_update_invoice":
      return executeProposedUpdate(ds, args);
    case "propose_create_invoice":
      return executeProposedCreate(ds, args);
    case "propose_delete_invoice":
      return executeProposedDelete(ds, args);
    default:
      return composeErrorSurface("Unknown write operation.", false);
  }
}

async function executeProposedUpdate(
  ds: DataSource,
  args: Record<string, unknown>,
): Promise<CanvasDocument> {
  const invoiceNumber = typeof args.invoiceNumber === "string" ? args.invoiceNumber : "";
  if (!invoiceNumber) {
    return composeErrorSurface("An invoice number is required for updates.", false);
  }

  const changes =
    typeof args.changes === "object" && args.changes !== null
      ? (args.changes as Record<string, unknown>)
      : {};
  const updateChanges = {
    status:
      typeof changes.status === "string" &&
      ["Draft", "Pending", "Overdue", "Paid"].includes(changes.status)
        ? (changes.status as InvoiceStatus)
        : undefined,
    amountCents:
      typeof changes.amountCents === "number" && Number.isFinite(changes.amountCents)
        ? Math.floor(changes.amountCents)
        : undefined,
    dueAt: typeof changes.dueAt === "string" ? changes.dueAt : undefined,
    description:
      typeof changes.description === "string" ? changes.description : undefined,
  };

  if (!hasInvoiceChanges(updateChanges)) {
    return composeErrorSurface("Provide at least one change to apply.", false);
  }

  const humanCommand =
    typeof args.humanCommand === "string"
      ? args.humanCommand
      : `Update invoice ${invoiceNumber}`;

  try {
    const result = await updateInvoiceWithLog(ds, {
      command: humanCommand,
      invoiceNumber,
      changes: updateChanges,
    });
    const current = await ds.invoices.getById(result.invoice.id);
    const account = current ? await ds.accounts.getById(current.accountId) : null;
    return composeInvoiceUpdateReceiptSurface({
      invoice: {
        id: result.invoice.id,
        invoiceNumber: result.invoice.invoiceNumber,
        accountId: result.invoice.accountId,
        accountName: account?.name ?? result.invoice.accountName,
        amountCents: result.invoice.amountCents,
        status: result.invoice.status,
        issuedAt: result.invoice.issuedAt,
        dueAt: result.invoice.dueAt,
        description: result.invoice.description,
        version: result.invoice.version,
      },
      before: result.before,
      actionLogId: result.actionLogId,
      noChange: result.noChange,
      issuedAtDisplay: formatDate(new Date(result.invoice.issuedAt)),
      dueAtDisplay: formatDate(new Date(result.invoice.dueAt)),
      executedAt: getAppNow().toISOString(),
    });
  } catch (error: unknown) {
    if (error instanceof InvoiceNotFoundError) {
      return composeRecordNotFoundSurface(error.invoiceNumber);
    }
    if (error instanceof InvoiceUpdateConflictError) {
      return composeConflictSurface(invoiceNumber);
    }
    if (error instanceof InvoiceNoChangeError) {
      return composeErrorSurface(
        "The invoice already matches the requested change.",
        false,
      );
    }
    return composeDatabaseFailureSurface();
  }
}

async function executeProposedCreate(
  ds: DataSource,
  args: Record<string, unknown>,
): Promise<CanvasDocument> {
  const accountName = typeof args.accountName === "string" ? args.accountName : "";
  const amountCents =
    typeof args.amountCents === "number" && Number.isFinite(args.amountCents)
      ? Math.floor(args.amountCents)
      : 0;
  if (!accountName || amountCents <= 0) {
    return composeErrorSurface(
      "Account name and a positive amount are required to create an invoice.",
      false,
    );
  }

  const accounts = await listAccounts(ds, {});
  const matched = accounts.find(
    (a) => a.name.toLowerCase() === accountName.toLowerCase(),
  );
  const accountId = matched?.id;

  const status =
    typeof args.status === "string" &&
    ["Draft", "Pending", "Overdue", "Paid"].includes(args.status)
      ? (args.status as InvoiceStatus)
      : "Pending";
  const issuedAt =
    typeof args.issuedAt === "string" ? args.issuedAt : serializeDateOnly(getAppNow());
  const dueAt =
    typeof args.dueAt === "string" ? args.dueAt : serializeDateOnly(getAppNow());
  const description = typeof args.description === "string" ? args.description : "";
  const humanCommand =
    typeof args.humanCommand === "string"
      ? args.humanCommand
      : `Create invoice for ${accountName}`;

  // If no matched account or match is ambiguous (not exact), render form
  if (!accountId) {
    return composeInvoiceCreateFormSurface({
      accounts: accounts.map((a) => ({ id: a.id, name: a.name })),
      prefill: {
        accountName,
        amountCents,
        dueAt,
        description,
      },
      matchedAccount: null,
    });
  }

  try {
    const result = await createInvoiceWithLog(ds, {
      command: humanCommand,
      accountId,
      amountCents,
      status,
      issuedAt,
      dueAt,
      description,
    });

    return composeInvoiceCreateReceiptSurface({
      invoice: {
        id: result.invoice.id,
        invoiceNumber: result.invoice.invoiceNumber,
        accountId: result.invoice.accountId,
        accountName: matched.name,
        amountCents: result.invoice.amountCents,
        status: result.invoice.status,
        issuedAt: result.invoice.issuedAt,
        dueAt: result.invoice.dueAt,
        description: result.invoice.description,
        version: result.invoice.version,
      },
      actionLogId: result.actionLogId,
      issuedAtDisplay: formatDate(new Date(result.invoice.issuedAt)),
      dueAtDisplay: formatDate(new Date(result.invoice.dueAt)),
      createdAt: result.invoice.createdAt,
    });
  } catch {
    return composeDatabaseFailureSurface();
  }
}

async function executeProposedDelete(
  ds: DataSource,
  args: Record<string, unknown>,
): Promise<CanvasDocument> {
  const invoiceNumber = typeof args.invoiceNumber === "string" ? args.invoiceNumber : "";
  if (!invoiceNumber) {
    return composeErrorSurface("An invoice number is required for deletion.", false);
  }

  try {
    return await handleDeleteInvoiceRun(ds, {
      intent: "DELETE_INVOICE",
      operation: "prepare_invoice_delete",
      arguments: { invoiceNumber },
      presentationKey: "invoice_delete_confirmation",
      humanReadable: `Delete invoice ${invoiceNumber}`,
    });
  } catch (error) {
    if (error instanceof Error) {
      return composeErrorSurface(error.message, false);
    }
    return composeDatabaseFailureSurface();
  }
}
