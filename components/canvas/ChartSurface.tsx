"use client";

import React from "react";
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  LineChart,
  Line,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  Legend,
} from "recharts";
import { Card } from "@/components/ui/Card";
import { Typography } from "@/components/ui/Typography";
import { t } from "@/locales";
import type { CanvasBlock } from "@/lib/canvas/blocks";
import { formatCentsCompact } from "@/lib/money";

interface Props {
  block: Extract<CanvasBlock, { type: "chart" }>;
}

const COLORS: Record<string, string> = {
  info: "var(--blue)",
  positive: "var(--green)",
  warning: "var(--orange)",
  danger: "var(--red)",
  neutral: "var(--text-tertiary)",
};

const DONUT_COLORS = [
  "var(--green)",
  "var(--blue)",
  "var(--red)",
  "var(--text-tertiary)",
];

function formatTooltipValue(value: unknown, name: unknown): string {
  if (typeof value !== "number") return String(value ?? "");
  return /amount|revenue|total/i.test(String(name))
    ? formatCentsCompact(value)
    : value.toLocaleString("en-US");
}

export function ChartSurface({ block }: Props) {
  const usesCurrency = block.series.some((series) =>
    /amount|revenue|total/i.test(series.key),
  );
  const formatAxisValue = (value: number) =>
    usesCurrency ? formatCentsCompact(value) : value.toLocaleString("en-US");

  return (
    <Card padding="md">
      <Typography variant="card-title" className="mb-1">
        {block.title}
      </Typography>
      {block.subtitle && (
        <Typography variant="body-small" className="mb-3">
          {block.subtitle}
        </Typography>
      )}

      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          {block.chartType === "donut" ? (
            <PieChart>
              <Pie
                data={block.data}
                dataKey={block.series[0]?.key ?? "value"}
                nameKey={block.categoryKey}
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={85}
                paddingAngle={3}
              >
                {block.data.map((_entry, index) => (
                  <Cell key={index} fill={DONUT_COLORS[index % DONUT_COLORS.length]} />
                ))}
              </Pie>
              <RechartsTooltip formatter={formatTooltipValue} />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
            </PieChart>
          ) : block.chartType === "bar" ? (
            <BarChart
              data={block.data}
              margin={{ top: 5, right: 10, bottom: 5, left: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="var(--border)"
                vertical={false}
              />
              <XAxis
                dataKey={block.categoryKey}
                tick={{ fontSize: 12, fill: "var(--text-tertiary)" }}
              />
              <YAxis
                tick={{ fontSize: 12, fill: "var(--text-tertiary)" }}
                tickFormatter={formatAxisValue}
              />
              <RechartsTooltip formatter={formatTooltipValue} />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              {block.series.map((s) => (
                <Bar
                  key={s.key}
                  dataKey={s.key}
                  name={s.label}
                  fill={COLORS[s.semantic] ?? "var(--blue)"}
                  radius={[4, 4, 0, 0]}
                />
              ))}
            </BarChart>
          ) : (
            <LineChart
              data={block.data}
              margin={{ top: 5, right: 10, bottom: 5, left: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="var(--border)"
                vertical={false}
              />
              <XAxis
                dataKey={block.categoryKey}
                tick={{ fontSize: 12, fill: "var(--text-tertiary)" }}
              />
              <YAxis
                tick={{ fontSize: 12, fill: "var(--text-tertiary)" }}
                tickFormatter={formatAxisValue}
              />
              <RechartsTooltip formatter={formatTooltipValue} />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              {block.series.map((s) => (
                <Line
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={s.label}
                  stroke={COLORS[s.semantic] ?? "var(--blue)"}
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              ))}
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>

      <div className="sr-only">
        <Typography variant="body-small">{t("canvas.chartTextSummary")}</Typography>
        <ul>
          {block.data.map((row, index) => (
            <li key={index}>
              {String(row[block.categoryKey] ?? "")}:{" "}
              {block.series
                .map(
                  (series) =>
                    `${series.label} ${formatTooltipValue(row[series.key], series.key)}`,
                )
                .join(", ")}
            </li>
          ))}
        </ul>
      </div>

      {block.summary && (
        <div className="mt-3 rounded-lg bg-accent-soft px-3 py-2">
          <Typography variant="caption" className="font-medium text-accent">
            {t("canvas.computedInsight")}
          </Typography>
          <Typography variant="body-small" className="mt-0.5">
            {block.summary}
          </Typography>
        </div>
      )}
    </Card>
  );
}
