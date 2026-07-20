import type { CanvasDocument } from "@/lib/canvas/schema";
import { formatCents } from "@/lib/money";
import { formatDate, getAppNow, parseDateOnly } from "@/lib/dates";
import { t } from "@/locales";
import { generatedAt, nextId } from "./composers-shared";

export type InvoiceStatusLiteral = "Draft" | "Pending" | "Overdue" | "Paid";

export interface InvoiceUpdateReceiptData {
  invoice: {
    id: string;
    invoiceNumber: string;
    accountId: string;
    accountName: string;
    amountCents: number;
    status: InvoiceStatusLiteral;
    issuedAt: string;
    dueAt: string;
    description: string;
    version: number;
  };
  before: {
    status: InvoiceStatusLiteral;
    amountCents: number;
    dueAt: string;
    description: string;
    version: number;
  };
  actionLogId: string;
  noChange?: boolean;
  issuedAtDisplay?: string;
  dueAtDisplay?: string;
  executedAt?: string;
}

function formatField(value: string, type: "currency" | "text" | "date"): string {
  if (type === "currency") {
    const cents = Number(value);
    if (Number.isFinite(cents)) return formatCents(cents);
  }
  if (type === "date") {
    const parsed = parseDateOnly(value);
    if (parsed) return formatDate(parsed);
    // Handle ISO datetime strings by extracting the date portion (before "T")
    const dateOnly = value.split("T")[0];
    if (dateOnly && dateOnly.length === 10) {
      const fallback = parseDateOnly(dateOnly);
      if (fallback) return formatDate(fallback);
    }
  }
  return value;
}

export function composeInvoiceUpdateReceiptSurface(
  data: InvoiceUpdateReceiptData,
): CanvasDocument {
  const {
    invoice,
    before,
    actionLogId,
    noChange,
    issuedAtDisplay,
    dueAtDisplay,
    executedAt,
  } = data;

  const changeFields: Array<{ label: string; before: string; after: string }> = [];

  if (invoice.status !== before.status) {
    changeFields.push({
      label: t("canvas.updateReceiptFieldStatusBefore"),
      before: before.status,
      after: invoice.status,
    });
  }
  if (invoice.amountCents !== before.amountCents) {
    changeFields.push({
      label: t("canvas.updateReceiptFieldAmountBefore"),
      before: formatCents(before.amountCents),
      after: formatCents(invoice.amountCents),
    });
  }
  if (invoice.dueAt !== before.dueAt) {
    changeFields.push({
      label: t("canvas.updateReceiptFieldDueBefore"),
      before: formatField(before.dueAt, "date"),
      after: formatField(invoice.dueAt, "date"),
    });
  }
  if (invoice.description !== before.description) {
    changeFields.push({
      label: t("canvas.updateReceiptFieldDescriptionBefore"),
      before: before.description,
      after: invoice.description,
    });
  }

  if (noChange) {
    changeFields.length = 0;
    changeFields.push({
      label: t("canvas.updateReceiptFieldStatusBefore"),
      before: invoice.status,
      after: invoice.status,
    });
  }

  const issuedAtLabel = issuedAtDisplay ?? formatField(invoice.issuedAt, "date");
  const dueAtLabel = dueAtDisplay ?? formatField(invoice.dueAt, "date");

  const executedAtLabel = formatDate(executedAt ? new Date(executedAt) : getAppNow());

  return {
    id: nextId("update-invoice-receipt"),
    requestLabel: t("canvas.updateInvoiceRequest"),
    title: noChange
      ? t("canvas.updateInvoiceNoChange", { status: invoice.status })
      : t("canvas.updateInvoiceReceiptTitle"),
    subtitle: t("canvas.updateInvoiceReceiptSubtitle", {
      entity: `${invoice.invoiceNumber} (${invoice.accountName})`,
    }),
    status: "SUCCESS",
    generatedAt: generatedAt(),
    blocks: [
      {
        type: "change_receipt",
        id: "update-invoice-receipt-block",
        semantic: "success",
        operation: "UPDATE",
        title: noChange
          ? t("canvas.updateInvoiceNoChange", { status: invoice.status })
          : t("canvas.updateInvoiceReceiptTitle"),
        entityType: "Invoice",
        entityLabel: invoice.invoiceNumber,
        entityId: invoice.id,
        fields: changeFields,
        metadata: [
          {
            label: t("canvas.invoiceColumn"),
            value: invoice.invoiceNumber,
          },
          {
            label: t("canvas.updateInvoiceContextLabel"),
            value: t("canvas.updateInvoiceContextValue", {
              issuedAt: issuedAtLabel,
              dueAt: dueAtLabel,
            }),
          },
          {
            label: t("canvas.updateInvoiceExecutedAt"),
            value: executedAtLabel,
          },
          {
            label: t("canvas.updateInvoiceMetadataSection"),
            value: `${t("common.version")} ${invoice.version} - ${t("invoices.amount")} ${formatCents(invoice.amountCents)}`,
          },
        ],
        actionLogId,
        undoAvailable: !noChange,
      },
    ],
  };
}
