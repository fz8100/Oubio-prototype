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
            <CartesianGrid strokeDasharray="3 3" stroke="#e4e9f0" vertical={false} />
            <XAxis
              dataKey="month"
              tick={{ fontSize: 12, fill: "#8d98a7" }}
              axisLine={{ stroke: "#e4e9f0" }}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 12, fill: "#8d98a7" }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`}
            />
            <Tooltip
              contentStyle={{
                borderRadius: "10px",
                border: "1px solid #e4e9f0",
                boxShadow: "0 18px 45px rgba(34,48,65,0.16)",
              }}
              formatter={(value: number) => [`$${value.toLocaleString()}`, undefined]}
            />
            <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
            <Line
              type="monotone"
              dataKey="invoiced"
              name={t("crmDashboard.totalInvoiced")}
              stroke="#12282d"
              strokeWidth={2}
              dot={{ r: 3, fill: "#12282d" }}
              activeDot={{ r: 5 }}
            />
            <Line
              type="monotone"
              dataKey="collected"
              name={t("crmDashboard.totalCollected")}
              stroke="#3d8bfd"
              strokeWidth={2}
              dot={{ r: 3, fill: "#3d8bfd" }}
              activeDot={{ r: 5 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
