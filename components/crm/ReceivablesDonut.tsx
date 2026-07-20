"use client";

import React from "react";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { Card } from "@/components/ui/Card";
import { Typography } from "@/components/ui/Typography";
import { formatCentsCompact } from "@/lib/money";
import { t } from "@/locales";
import type { DashboardMetrics } from "@/lib/queries/dashboard";

interface ReceivablesDonutProps {
  metrics: DashboardMetrics;
}

// Use CSS variable tokens for chart colors — resolves to design-token values
const DONUT_COLORS = [
  "var(--green)",
  "var(--blue)",
  "var(--red)",
  "var(--text-tertiary)",
];

export function ReceivablesDonut({ metrics }: ReceivablesDonutProps) {
  const data = [
    {
      name: t("invoices.filterPaid"),
      value: metrics.paidAmountCents,
      count: metrics.paidCount,
    },
    {
      name: t("invoices.filterPending"),
      value: metrics.pendingAmountCents,
      count: metrics.pendingCount,
    },
    {
      name: t("invoices.filterOverdue"),
      value: metrics.overdueAmountCents,
      count: metrics.overdueCount,
    },
    {
      name: t("invoices.filterDraft"),
      value: metrics.draftAmountCents,
      count: metrics.draftCount,
    },
  ].filter((d) => d.count > 0);

  return (
    <Card padding="md">
      <Typography variant="card-title" className="mb-4">
        {t("crmDashboard.receivablesByStatus")}
      </Typography>
      <div className="flex h-64 items-center gap-4">
        <div className="h-full w-1/2">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={80}
                paddingAngle={3}
                dataKey="value"
              >
                {data.map((_, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={DONUT_COLORS[index % DONUT_COLORS.length]}
                  />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="flex w-1/2 flex-col gap-2">
          <Typography variant="metric-value" className="text-center">
            {formatCentsCompact(metrics.totalInvoiceAmountCents)}
          </Typography>
          <Typography variant="caption" className="text-center">
            {t("crmDashboard.totalAmount")}
          </Typography>
          <div className="mt-2 flex flex-col gap-1.5">
            {data.map((d, i) => (
              <div key={d.name} className="flex items-center gap-2 text-[13px]">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: DONUT_COLORS[i % DONUT_COLORS.length] }}
                />
                <Typography variant="caption" as="span">
                  {d.name}
                </Typography>
                <Typography
                  variant="body-small"
                  as="span"
                  className="ml-auto font-medium"
                >
                  {d.count}
                </Typography>
                <Typography variant="caption" as="span">
                  {formatCentsCompact(d.value)}
                </Typography>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}
