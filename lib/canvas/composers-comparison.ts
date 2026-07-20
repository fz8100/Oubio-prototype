import type { CanvasDocument } from "@/lib/canvas/schema";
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

export function composeInvoiceComparisonSurface(
  paidCount: number,
  paidAmountCents: number,
  overdueCount: number,
  overdueAmountCents: number,
  monthTotalAmountCents: number,
): CanvasDocument {
  const month = currentMonthLabel();
  const overduePercent =
    monthTotalAmountCents > 0
      ? Math.round((overdueAmountCents / monthTotalAmountCents) * 1000) / 10
      : 0;

  return {
    id: nextId("comparison"),
    requestLabel: t("canvas.comparisonRequest"),
    title: t("canvas.comparisonTitle", { month }),
    subtitle: t("canvas.comparisonSubtitle", {
      paidCount,
      paidAmount: formatCentsCompact(paidAmountCents),
      overdueCount,
      overdueAmount: formatCentsCompact(overdueAmountCents),
    }),
    status: "READY",
    generatedAt: generatedAt(),
    blocks: [
      {
        type: "metric_grid",
        id: "comparison-metrics",
        columns: 3,
        metrics: [
          {
            label: t("canvas.paidThisMonth"),
            value: `${paidCount} / ${formatCentsCompact(paidAmountCents)}`,
            icon: "dollar",
            semantic: "positive",
          },
          {
            label: t("canvas.overdueThisMonth"),
            value: `${overdueCount} / ${formatCentsCompact(overdueAmountCents)}`,
            icon: "invoice",
            semantic: "danger",
          },
          {
            label: t("canvas.monthTotalInvoiced", { month }),
            value: formatCentsCompact(monthTotalAmountCents),
            icon: "trend",
            semantic: "neutral",
          },
        ],
      },
      {
        type: "chart",
        id: "comparison-chart",
        title: t("canvas.comparisonChartTitle"),
        subtitle: t("canvas.comparisonChartSubtitle", { month }),
        chartType: "bar",
        data: [
          { name: t("invoices.filterPaid"), amount: paidAmountCents },
          { name: t("invoices.filterOverdue"), amount: overdueAmountCents },
        ],
        categoryKey: "name",
        series: [{ key: "amount", label: t("canvas.amount"), semantic: "neutral" }],
        summary: t("canvas.comparisonSummary", { percent: overduePercent }),
      },
      {
        type: "data_table",
        id: "comparison-breakdown",
        title: t("canvas.breakdown"),
        columns: [
          { key: "status", label: t("canvas.statusColumn"), format: "status" },
          { key: "count", label: t("canvas.count"), align: "right" },
          {
            key: "amount",
            label: t("canvas.amount"),
            align: "right",
            format: "currency",
          },
        ],
        rows: [
          { status: "Paid", count: paidCount, amount: paidAmountCents },
          { status: "Overdue", count: overdueCount, amount: overdueAmountCents },
        ],
        emptyMessage: t("common.noResults"),
      },
    ],
  };
}
