import type { CanvasDocument } from "@/lib/canvas/schema";
import { formatCents } from "@/lib/money";
import { getAppNow, formatDate, serializeDateOnly } from "@/lib/dates";
import { t } from "@/locales";

function nextId(prefix: string): string {
  return `${prefix}-${getAppNow()
    .toISOString()
    .replace(/[^0-9]/g, "")}`;
}

function generatedAt(): string {
  return getAppNow().toISOString();
}

function parseDateOnlyForComposer(value: string): Date {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return new Date(0);
  return parsed;
}

export interface InvoiceCreateFormPrefill {
  accountId?: string;
  accountName?: string;
  amountCents?: number;
  dueAt?: string;
  description?: string;
}

export interface InvoiceCreateFormOptions {
  accounts: Array<{ id: string; name: string }>;
  prefill?: InvoiceCreateFormPrefill;
  matchedAccount?: { id: string; name: string } | null;
}

export function composeInvoiceCreateFormSurface(
  options: InvoiceCreateFormOptions,
): CanvasDocument {
  const now = getAppNow();
  const today = serializeDateOnly(now);
  const matched =
    options.matchedAccount ??
    (options.prefill?.accountId
      ? (options.accounts.find((account) => account.id === options.prefill?.accountId) ??
        null)
      : options.prefill?.accountName
        ? (options.accounts.find(
            (account) =>
              account.name.toLowerCase() ===
              (options.prefill?.accountName ?? "").toLowerCase(),
          ) ?? null)
        : null);

  const accountOptions = options.accounts.map((account) => ({
    label: account.name,
    value: account.id,
  }));

  const amountPrefill =
    options.prefill?.amountCents && options.prefill.amountCents > 0
      ? (options.prefill.amountCents / 100).toLocaleString("en-US", {
          minimumFractionDigits: 0,
          maximumFractionDigits: 2,
        })
      : "";

  const formBlock = {
    type: "form" as const,
    id: "create-invoice-form",
    title: t("canvas.createInvoiceFormTitle"),
    description: matched
      ? t("canvas.createInvoiceFormDescriptionMatched", { account: matched.name })
      : t("canvas.createInvoiceFormDescription"),
    operation: "create_invoice" as const,
    fields: [
      {
        name: "accountId",
        label: t("canvas.createInvoiceAccountLabel"),
        fieldType: "select" as const,
        required: true,
        value: matched?.id ?? "",
        options: accountOptions,
        helpText: matched
          ? t("canvas.createInvoiceAccountHelpMatched", { account: matched.name })
          : t("canvas.createInvoiceAccountHelp"),
      },
      {
        name: "amount",
        label: t("canvas.createInvoiceAmountLabel"),
        fieldType: "currency" as const,
        required: true,
        value: amountPrefill,
        helpText: t("canvas.createInvoiceAmountHelp"),
      },
      {
        name: "issuedAt",
        label: t("canvas.createInvoiceIssuedLabel"),
        fieldType: "date" as const,
        required: true,
        value: today,
        helpText: t("canvas.createInvoiceIssuedHelp"),
      },
      {
        name: "dueAt",
        label: t("canvas.createInvoiceDueLabel"),
        fieldType: "date" as const,
        required: true,
        value: options.prefill?.dueAt ?? "",
        helpText: t("canvas.createInvoiceDueHelp"),
      },
      {
        name: "status",
        label: t("canvas.createInvoiceStatusLabel"),
        fieldType: "select" as const,
        required: true,
        value: "Pending",
        options: [
          { label: t("invoices.filterDraft"), value: "Draft" },
          { label: t("invoices.filterPending"), value: "Pending" },
          { label: t("invoices.filterOverdue"), value: "Overdue" },
          { label: t("invoices.filterPaid"), value: "Paid" },
        ],
        helpText: t("canvas.createInvoiceStatusHelp"),
      },
      {
        name: "description",
        label: t("canvas.createInvoiceDescriptionLabel"),
        fieldType: "textarea" as const,
        required: true,
        value: options.prefill?.description ?? "",
        helpText: t("canvas.createInvoiceDescriptionHelp"),
      },
    ],
    submitLabel: t("canvas.createInvoiceSubmit"),
    secondaryLabel: t("common.cancel"),
  };

  const blocks: CanvasDocument["blocks"] = [];
  if (matched) {
    blocks.push({
      type: "metric_grid",
      id: "create-invoice-summary",
      columns: 3,
      metrics: [
        {
          label: t("canvas.createInvoiceSummaryAccount"),
          value: matched.name,
          icon: "account",
          semantic: "info",
        },
        {
          label: t("canvas.createInvoiceSummaryAmount"),
          value: options.prefill?.amountCents
            ? formatCents(options.prefill.amountCents)
            : t("canvas.createInvoiceSummaryAmountEmpty"),
          icon: "dollar",
          semantic: "neutral",
        },
        {
          label: t("canvas.createInvoiceSummaryDue"),
          value: options.prefill?.dueAt
            ? formatDate(parseDateOnlyForComposer(options.prefill.dueAt))
            : t("canvas.createInvoiceSummaryDueEmpty"),
          icon: "clock",
          semantic: "info",
        },
      ],
    });
  }
  blocks.push(formBlock);

  return {
    id: nextId("create-invoice"),
    requestLabel: t("canvas.createInvoiceRequest"),
    title: t("canvas.createInvoiceFormTitle"),
    subtitle: matched
      ? t("canvas.createInvoiceFormSubtitleMatched", { account: matched.name })
      : t("canvas.createInvoiceFormSubtitle"),
    status: "AWAITING_INPUT",
    generatedAt: generatedAt(),
    blocks,
  };
}

export interface InvoiceCreateReceiptData {
  invoice: {
    id: string;
    invoiceNumber: string;
    accountId: string;
    accountName: string;
    amountCents: number;
    status: string;
    issuedAt: string;
    dueAt: string;
    description: string;
    version: number;
  };
  actionLogId: string;
  issuedAtDisplay?: string;
  dueAtDisplay?: string;
  createdAt: string;
}

export function composeInvoiceCreateReceiptSurface(
  data: InvoiceCreateReceiptData,
): CanvasDocument {
  const issuedAt = new Date(data.invoice.issuedAt);
  const dueAt = new Date(data.invoice.dueAt);

  return {
    id: nextId("create-invoice-receipt"),
    requestLabel: t("canvas.createInvoiceRequest"),
    title: t("canvas.createInvoiceReceiptTitle"),
    subtitle: t("canvas.createInvoiceReceiptSubtitle", {
      account: data.invoice.accountName,
    }),
    status: "SUCCESS",
    generatedAt: generatedAt(),
    blocks: [
      {
        type: "change_receipt",
        id: "create-invoice-receipt-block",
        semantic: "success",
        operation: "CREATE",
        title: t("canvas.createInvoiceReceiptTitle"),
        entityType: "Invoice",
        entityLabel: data.invoice.invoiceNumber,
        entityId: data.invoice.id,
        fields: [
          {
            label: t("canvas.createInvoiceAccountLabel"),
            before: "—",
            after: data.invoice.accountName,
          },
          {
            label: t("canvas.createInvoiceAmountLabel"),
            before: "—",
            after: formatCents(data.invoice.amountCents),
          },
          {
            label: t("canvas.createInvoiceStatusLabel"),
            before: "—",
            after: data.invoice.status,
          },
          {
            label: t("canvas.createInvoiceIssuedLabel"),
            before: "—",
            after: data.issuedAtDisplay ?? formatDate(issuedAt),
          },
          {
            label: t("canvas.createInvoiceDueLabel"),
            before: "—",
            after: data.dueAtDisplay ?? formatDate(dueAt),
          },
          {
            label: t("canvas.createInvoiceDescriptionLabel"),
            before: "—",
            after: data.invoice.description,
          },
        ],
        metadata: [
          {
            label: t("canvas.invoiceColumn"),
            value: data.invoice.invoiceNumber,
          },
          {
            label: t("canvas.createReceiptCreatedAt"),
            value: new Date(data.createdAt).toLocaleString("en-US", {
              timeZone: "UTC",
            }),
          },
        ],
        actionLogId: data.actionLogId,
        undoAvailable: true,
      },
    ],
  };
}
