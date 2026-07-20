"use client";

import React from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { Card } from "@/components/ui/Card";
import { Typography } from "@/components/ui/Typography";
import { REVENUE_HISTORY } from "@/lib/dashboard/chart-data";
import { t } from "@/locales";

export function RevenueTrendChart() {
  return (
    <Card padding="md">
      <Typography variant="card-title" className="mb-4">
        {t("crmDashboard.revenueTrend")}
      </Typography>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={REVENUE_HISTORY}
            margin={{ top: 5, right: 10, bottom: 5, left: 0 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="var(--border)"
              vertical={false}
            />
            <XAxis
              dataKey="month"
              tick={{ fontSize: 12, fill: "var(--text-tertiary)" }}
              axisLine={{ stroke: "var(--border)" }}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 12, fill: "var(--text-tertiary)" }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`}
            />
            <Tooltip
              contentStyle={{
                borderRadius: "10px",
                border: "1px solid var(--border)",
                boxShadow: "var(--shadow-popover)",
              }}
              formatter={(value: number) => [`$${value.toLocaleString()}`, undefined]}
            />
            <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
            <Line
              type="monotone"
              dataKey="invoiced"
              name={t("crmDashboard.totalInvoiced")}
              stroke="var(--accent)"
              strokeWidth={2}
              dot={{ r: 3, fill: "var(--accent)" }}
              activeDot={{ r: 5 }}
            />
            <Line
              type="monotone"
              dataKey="collected"
              name={t("crmDashboard.totalCollected")}
              stroke="var(--blue)"
              strokeWidth={2}
              dot={{ r: 3, fill: "var(--blue)" }}
              activeDot={{ r: 5 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
