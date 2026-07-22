import type { CanvasDocument } from "@/lib/canvas/schema";
import type { DashboardMetrics } from "@/lib/queries/dashboard";
import type { InvoiceRow } from "@/lib/queries/invoices";
import { formatCentsCompact } from "@/lib/money";
import { t } from "@/locales";
import { generatedAt, nextId } from "./composers-shared";

export { composeDashboardSurface } from "./composers-dashboard";

export {
  composeInvoiceCreateFormSurface,
  composeInvoiceCreateReceiptSurface,
  type InvoiceCreateFormOptions,
  type InvoiceCreateFormPrefill,
  type InvoiceCreateReceiptData,
} from "./composers-invoice-create";

export {
  composeInvoiceUpdateReceiptSurface,
  type InvoiceUpdateReceiptData,
  type InvoiceStatusLiteral,
} from "./composers-invoice-update";

export { composeInvoiceComparisonSurface } from "./composers-comparison";

export { composeUndoReceipt, composeManualReview } from "./composers-undo";

export {
  composeDeleteConfirmation,
  composeDeleteReceipt,
  composeRecordChanged,
  composeExpiredSurface,
  type DeleteConfirmationData,
  type DeleteReceiptData,
} from "./composers-delete";

export {
  composeUnsupportedRequestSurface,
  composeAmbiguousInvoiceSurface,
  composeRecordNotFoundSurface,
  composeInvalidAmountDateSurface,
  composeMalformedPlannerSurface,
  composeConflictSurface,
  composePendingExpiredSurface,
  composePendingAlreadyUsedSurface,
  composeUndoCompletedSurface,
  composeRecordDeletedSurface,
  composeMissingAccountRelationSurface,
  composeDatabaseFailureSurface,
  composeStaleSessionSurface,
  composeMalformedSnapshotSurface,
  composeBatchUpdateNotSupportedSurface,
  composeNothingToUndoSurface,
  composeCapabilitiesSurface,
} from "./composers-errors";

export {
  composeInvoiceDetailSurface,
  composeAccountSummarySurface,
} from "./composers-inspect";

export function composePendingInvoiceSurface(
  metrics: Pick<
    DashboardMetrics,
    | "pendingCount"
    | "pendingAmountCents"
    | "pendingDueWithin14Count"
    | "pendingDueWithin14AmountCents"
  >,
  invoices: InvoiceRow[],
): CanvasDocument {
  return {
    id: nextId("pending"),
    requestLabel: t("canvas.pendingRequest"),
    title: t("canvas.pendingInvoices"),
    subtitle: t("canvas.pendingSubtitle", {
      count: metrics.pendingCount,
      total: formatCentsCompact(metrics.pendingAmountCents),
    }),
    status: "READY",
    generatedAt: generatedAt(),
    blocks: [
      {
        type: "metric_grid",
        id: "pending-metrics",
        columns: 3,
        metrics: [
          {
            label: t("canvas.pendingInvoices"),
            value: String(metrics.pendingCount),
            icon: "invoice",
            semantic: "info",
          },
          {
            label: t("canvas.total"),
            value: formatCentsCompact(metrics.pendingAmountCents),
            icon: "dollar",
            semantic: "neutral",
          },
          {
            label: t("canvas.dueWithin14Days"),
            value: `${metrics.pendingDueWithin14Count} / ${formatCentsCompact(metrics.pendingDueWithin14AmountCents)}`,
            icon: "clock",
            semantic: "warning",
          },
        ],
      },
      {
        type: "data_table",
        id: "pending-table",
        title: t("canvas.results", { count: invoices.length }),
        columns: [
          { key: "invoiceNumber", label: t("canvas.invoiceNumber") },
          { key: "accountName", label: t("canvas.account") },
          {
            key: "amountCents",
            label: t("canvas.amount"),
            align: "right",
            format: "currency",
          },
          { key: "status", label: t("canvas.statusColumn"), format: "status" },
          { key: "dueAt", label: t("canvas.dueDate"), format: "date" },
        ],
        rows: invoices.map((row) => ({
          id: row.id,
          invoiceNumber: row.invoiceNumber,
          accountName: row.accountName,
          amountCents: row.amountCents,
          status: row.status,
          dueAt: row.dueAt.toISOString(),
        })),
        emptyMessage: t("canvas.noPendingInvoices"),
        footer: {
          label: t("canvas.totalPending"),
          value: formatCentsCompact(metrics.pendingAmountCents),
        },
      },
    ],
  };
}

export function composeFilteredInvoiceSurface(
  invoices: InvoiceRow[],
  filters: Array<{ key: string; label: string }>,
): CanvasDocument {
  const total = invoices.reduce((sum, row) => sum + row.amountCents, 0);
  const count = invoices.length;
  const amountFilter = filters.find((f) => f.key === "amount");
  const statusFilter = filters.find((f) => f.key === "status");
  const accountFilter = filters.find((f) => f.key === "account");

  // Derive the title from the actual filters present.
  const rawAmountLabel = amountFilter?.label.replace(/^Amount > /, "");
  let title: string;
  if (statusFilter && amountFilter && rawAmountLabel) {
    title = `${statusFilter.label} invoices above ${rawAmountLabel}`;
  } else if (statusFilter) {
    title = `${statusFilter.label} invoices`;
  } else if (amountFilter && rawAmountLabel) {
    title = t("canvas.invoicesAboveAmount", { amount: rawAmountLabel });
  } else {
    title = t("canvas.allInvoices");
  }
  if (accountFilter) {
    title = `${title} ${t("canvas.filteredForAccount", { account: accountFilter.label })}`;
  }

  const requestLabel = statusFilter
    ? t("canvas.filteredRequest", { status: statusFilter.label })
    : accountFilter
      ? t("canvas.filteredRequest", { status: accountFilter.label })
      : title;
  return {
    id: nextId("filter"),
    requestLabel,
    title,
    subtitle: t("canvas.filteredSubtitle", {
      count,
      total: formatCentsCompact(total),
    }),
    status: "READY",
    generatedAt: generatedAt(),
    blocks: [
      {
        type: "data_table",
        id: "filter-table",
        title: t("canvas.results", { count: invoices.length }),
        columns: [
          { key: "invoiceNumber", label: t("canvas.invoiceNumber") },
          { key: "accountName", label: t("canvas.account") },
          { key: "status", label: t("canvas.statusColumn"), format: "status" },
          {
            key: "amountCents",
            label: t("canvas.amount"),
            align: "right",
            format: "currency",
          },
          { key: "dueAt", label: t("canvas.dueDate"), format: "date" },
        ],
        rows: invoices.map((row) => ({
          id: row.id,
          invoiceNumber: row.invoiceNumber,
          accountName: row.accountName,
          status: row.status,
          amountCents: row.amountCents,
          dueAt: row.dueAt.toISOString(),
        })),
        activeFilters: filters,
        clearFiltersLabel: t("canvas.clearFilters"),
        emptyMessage: t("canvas.noMatchingInvoices"),
      },
    ],
  };
}

const UNSUPPORTED_EXAMPLES: string[] = [
  "How many invoices are pending?",
  "Show overdue invoices above $5,000.",
  "Compare paid and overdue invoices this month.",
  "Create an invoice for Northstar Labs for $8,500.",
  "Mark invoice INV-2026-1047 as paid.",
  "Delete invoice INV-2026-1052.",
];

export function composeUnsupportedSurface(humanReadable: string): CanvasDocument {
  return {
    id: nextId("unsupported"),
    requestLabel: humanReadable,
    title: t("canvas.unsupportedTitle"),
    subtitle: t("canvas.unsupportedExplanation"),
    status: "ERROR",
    generatedAt: generatedAt(),
    blocks: [
      {
        type: "unsupported",
        id: "unsupported-block",
        title: t("canvas.unsupportedTitle"),
        explanation: t("canvas.unsupportedPlannerExplanation"),
        examples: UNSUPPORTED_EXAMPLES,
        recoveryLabel: t("canvas.unsupportedRecovery"),
      },
    ],
  };
}

export function composeErrorSurface(message: string, retryable: boolean): CanvasDocument {
  return {
    id: nextId("error"),
    requestLabel: message,
    title: t("canvas.errorTitle"),
    status: "ERROR",
    generatedAt: generatedAt(),
    blocks: [
      {
        type: "error",
        id: "error-block",
        code: "EXECUTION_ERROR",
        title: t("canvas.errorTitle"),
        explanation: message,
        recoveryLabel: retryable ? t("canvas.retryAction") : t("canvas.rephraseRequest"),
        retryable,
      },
    ],
  };
}
