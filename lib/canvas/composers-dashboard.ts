import type { CanvasDocument } from "@/lib/canvas/schema";
import type { DashboardMetrics } from "@/lib/queries/dashboard";
import type { InvoiceRow } from "@/lib/queries/invoices";
import { formatCentsCompact } from "@/lib/money";
import { getAppNow } from "@/lib/dates";
import { t } from "@/locales";
import { generatedAt, nextId } from "./composers-shared";

function currentMonthLabel(): string {
  return getAppNow().toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function composeDashboardSurface(
  metrics: DashboardMetrics,
  recent: InvoiceRow[],
): CanvasDocument {
  const month = currentMonthLabel();
  return {
    id: nextId("dashboard"),
    requestLabel: t("canvas.dashboardRequest"),
    title: t("canvas.dashboardTitle", { month }),
    subtitle: t("canvas.dashboardSubtitle", { month }),
    status: "READY",
    generatedAt: generatedAt(),
    blocks: [
      {
        type: "metric_grid",
        id: "dashboard-metrics",
        columns: 4,
        metrics: [
          {
            label: t("canvas.metricOutstanding"),
            value: formatCentsCompact(metrics.outstandingAmountCents),
            icon: "dollar",
            semantic: metrics.outstandingAmountCents > 0 ? "neutral" : "positive",
          },
          {
            label: t("canvas.metricOverdue"),
            value: `${metrics.overdueCount} / ${formatCentsCompact(metrics.overdueAmountCents)}`,
            icon: "invoice",
            semantic: metrics.overdueCount > 0 ? "danger" : "positive",
          },
          {
            label: t("canvas.metricPaidThisMonth"),
            value: formatCentsCompact(metrics.paidAmountCents),
            icon: "trend",
            semantic: "positive",
          },
          {
            label: t("canvas.metricActiveAccounts"),
            value: `${metrics.activeAccounts}`,
            icon: "account",
            semantic: "neutral",
          },
        ],
      },
      {
        type: "data_table",
        id: "dashboard-recent",
        title: t("canvas.recentInvoices"),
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
        rows: recent.map((row) => ({
          id: row.id,
          invoiceNumber: row.invoiceNumber,
          accountName: row.accountName,
          status: row.status,
          amountCents: row.amountCents,
          dueAt: row.dueAt.toISOString(),
        })),
        emptyMessage: t("canvas.noMatchingInvoices"),
      },
    ],
  };
}
