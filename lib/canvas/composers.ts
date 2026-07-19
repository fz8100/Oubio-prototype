import type { CanvasDocument } from "@/lib/canvas/schema";
import type { DashboardMetrics } from "@/lib/queries/dashboard";
import type { InvoiceRow } from "@/lib/queries/invoices";
import { formatCentsCompact } from "@/lib/money";

let docIdCounter = 0;
function nextId(prefix = "doc"): string {
  docIdCounter++;
  return `${prefix}-${Date.now()}-${docIdCounter}`;
}

// ── Scenario A — Pending Invoice Surface ──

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
    requestLabel: "Show pending invoices",
    title: "Pending invoices",
    subtitle: `${metrics.pendingCount} pending invoices totaling ${formatCentsCompact(metrics.pendingAmountCents)}`,
    status: "READY",
    generatedAt: new Date().toISOString(),
    blocks: [
      {
        type: "metric_grid",
        id: "pending-metrics",
        columns: 3,
        metrics: [
          {
            label: "Pending invoices",
            value: String(metrics.pendingCount),
            icon: "invoice",
            semantic: "info",
          },
          {
            label: "Total amount",
            value: formatCentsCompact(metrics.pendingAmountCents),
            icon: "dollar",
            semantic: "neutral",
          },
          {
            label: "Due within 14 days",
            value: `${metrics.pendingDueWithin14Count} / ${formatCentsCompact(metrics.pendingDueWithin14AmountCents)}`,
            icon: "clock",
            semantic: "warning",
          },
        ],
      },
      {
        type: "data_table",
        id: "pending-table",
        columns: [
          { key: "invoiceNumber", label: "Invoice", format: "text" },
          { key: "accountName", label: "Account", format: "text" },
          { key: "amountCents", label: "Amount", align: "right", format: "currency" },
          { key: "status", label: "Status", format: "status" },
          { key: "dueAt", label: "Due", format: "date" },
        ],
        rows: invoices.map((inv) => ({
          invoiceNumber: inv.invoiceNumber,
          accountName: inv.accountName,
          amountCents: inv.amountCents,
          status: inv.status,
          dueAt: inv.dueAt.toISOString(),
        })),
        emptyMessage: "No pending invoices found.",
        footer: {
          label: "Total pending",
          value: formatCentsCompact(metrics.pendingAmountCents),
        },
      },
    ],
  };
}

// ── Scenario B — Filtered Invoice Surface ──

export function composeFilteredInvoiceSurface(
  count: number,
  totalCents: number,
  invoices: InvoiceRow[],
  filters: Array<{ key: string; label: string }>,
): CanvasDocument {
  return {
    id: nextId("filtered"),
    requestLabel: "Show overdue invoices above $5,000",
    title: "Overdue invoices above $5,000",
    subtitle: `${count} invoices totalling ${formatCentsCompact(totalCents)}`,
    status: "READY",
    generatedAt: new Date().toISOString(),
    blocks: [
      {
        type: "metric_grid",
        id: "filtered-metrics",
        columns: 2,
        metrics: [
          {
            label: "Overdue invoices",
            value: String(count),
            icon: "invoice",
            semantic: "danger",
          },
          {
            label: "Total amount",
            value: formatCentsCompact(totalCents),
            icon: "dollar",
            semantic: "danger",
          },
        ],
      },
      {
        type: "data_table",
        id: "filtered-table",
        columns: [
          { key: "invoiceNumber", label: "Invoice", format: "text" },
          { key: "accountName", label: "Account", format: "text" },
          { key: "amountCents", label: "Amount", align: "right", format: "currency" },
          { key: "status", label: "Status", format: "status" },
          { key: "dueAt", label: "Due", format: "date" },
        ],
        rows: invoices.map((inv) => ({
          invoiceNumber: inv.invoiceNumber,
          accountName: inv.accountName,
          amountCents: inv.amountCents,
          status: inv.status,
          dueAt: inv.dueAt.toISOString(),
        })),
        emptyMessage: "No invoices match the filter.",
        activeFilters: filters.map((f) => ({ key: f.key, label: f.label })),
        clearFiltersLabel: "Clear filters",
        footer: {
          label: "Total",
          value: formatCentsCompact(totalCents),
        },
      },
    ],
  };
}

// ── Scenario C — Invoice Comparison Surface ──

export function composeInvoiceComparisonSurface(
  paidCount: number,
  paidAmountCents: number,
  overdueCount: number,
  overdueAmountCents: number,
  julyTotalAmountCents: number,
): CanvasDocument {
  const overduePercent =
    julyTotalAmountCents > 0
      ? Math.round((overdueAmountCents / julyTotalAmountCents) * 1000) / 10
      : 0;

  return {
    id: nextId("comparison"),
    requestLabel: "Compare paid and overdue invoices this month",
    title: "Paid vs Overdue — July 2026",
    subtitle: `Paid ${paidCount} · ${formatCentsCompact(paidAmountCents)}  |  Overdue ${overdueCount} · ${formatCentsCompact(overdueAmountCents)}`,
    status: "READY",
    generatedAt: new Date().toISOString(),
    blocks: [
      {
        type: "metric_grid",
        id: "comparison-metrics",
        columns: 3,
        metrics: [
          {
            label: "Paid this month",
            value: `${paidCount} / ${formatCentsCompact(paidAmountCents)}`,
            icon: "dollar",
            semantic: "positive",
          },
          {
            label: "Overdue this month",
            value: `${overdueCount} / ${formatCentsCompact(overdueAmountCents)}`,
            icon: "invoice",
            semantic: "danger",
          },
          {
            label: "July total invoiced",
            value: formatCentsCompact(julyTotalAmountCents),
            icon: "trend",
            semantic: "neutral",
          },
        ],
      },
      {
        type: "chart",
        id: "comparison-chart",
        title: "Paid vs Overdue",
        subtitle: "July 2026 amounts",
        chartType: "bar",
        data: [
          { name: "Paid", amount: paidAmountCents },
          { name: "Overdue", amount: overdueAmountCents },
        ],
        categoryKey: "name",
        series: [{ key: "amount", label: "Amount", semantic: "neutral" }],
        summary: `Overdue receivables represent ${overduePercent}% of this month's invoiced amount.`,
      },
      {
        type: "data_table",
        id: "comparison-breakdown",
        title: "Breakdown",
        columns: [
          { key: "status", label: "Status", format: "status" },
          { key: "count", label: "Count", align: "right" },
          { key: "amount", label: "Amount", align: "right", format: "currency" },
        ],
        rows: [
          { status: "Paid", count: paidCount, amount: paidAmountCents },
          { status: "Overdue", count: overdueCount, amount: overdueAmountCents },
        ],
        emptyMessage: "No data",
      },
    ],
  };
}

// ── Unsupported Surface ──

export function composeUnsupportedSurface(humanReadable: string): CanvasDocument {
  return {
    id: nextId("unsupported"),
    requestLabel: humanReadable,
    title: "Request not supported",
    subtitle: "Oubio cannot process this request with the current capabilities.",
    status: "ERROR",
    generatedAt: new Date().toISOString(),
    blocks: [
      {
        type: "unsupported",
        id: "unsupported-block",
        title: "Request not supported",
        explanation: "Oubio could not understand or process this request.",
        examples: [
          "How many invoices are pending?",
          "Show overdue invoices above $5,000.",
          "Compare paid and overdue invoices this month.",
          "Create an invoice for Northstar Labs for $8,500.",
          "Mark invoice INV-2026-1047 as paid.",
          "Delete invoice INV-2026-1052.",
        ],
        recoveryLabel: "Try one of the example commands above.",
      },
    ],
  };
}

// ── Error Surface ──

export function composeErrorSurface(message: string, retryable: boolean): CanvasDocument {
  return {
    id: nextId("error"),
    requestLabel: message,
    title: "Something went wrong",
    status: "ERROR",
    generatedAt: new Date().toISOString(),
    blocks: [
      {
        type: "error",
        id: "error-block",
        code: "EXECUTION_ERROR",
        title: "Something went wrong",
        explanation: message,
        recoveryLabel: retryable ? "Try again" : "Please rephrase your request.",
        retryable,
      },
    ],
  };
}
