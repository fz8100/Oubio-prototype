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

interface Props {
  block: Extract<CanvasBlock, { type: "chart" }>;
}

const COLORS: Record<string, string> = {
  info: "#3d8bfd",
  positive: "#1fa76f",
  warning: "#f58a32",
  danger: "#d9485f",
  neutral: "#8d98a7",
};

export function ChartSurface({ block }: Props) {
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
                dataKey="value"
                nameKey={block.categoryKey}
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={85}
                paddingAngle={3}
              >
                {block.data.map((_entry, i) => (
                  <Cell
                    key={i}
                    fill={
                      COLORS[block.series[0]?.semantic ?? "neutral"] ??
                      COLORS[block.series[i % block.series.length]?.semantic ?? "neutral"]
                    }
                  />
                ))}
              </Pie>
              <RechartsTooltip />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
            </PieChart>
          ) : block.chartType === "bar" ? (
            <BarChart
              data={block.data}
              margin={{ top: 5, right: 10, bottom: 5, left: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e4e9f0" vertical={false} />
              <XAxis
                dataKey={block.categoryKey}
                tick={{ fontSize: 12, fill: "#8d98a7" }}
              />
              <YAxis tick={{ fontSize: 12, fill: "#8d98a7" }} />
              <RechartsTooltip />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              {block.series.map((s) => (
                <Bar
                  key={s.key}
                  dataKey={s.key}
                  name={s.label}
                  fill={COLORS[s.semantic] ?? "#3d8bfd"}
                  radius={[4, 4, 0, 0]}
                />
              ))}
            </BarChart>
          ) : (
            <LineChart
              data={block.data}
              margin={{ top: 5, right: 10, bottom: 5, left: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e4e9f0" vertical={false} />
              <XAxis
                dataKey={block.categoryKey}
                tick={{ fontSize: 12, fill: "#8d98a7" }}
              />
              <YAxis tick={{ fontSize: 12, fill: "#8d98a7" }} />
              <RechartsTooltip />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              {block.series.map((s) => (
                <Line
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={s.label}
                  stroke={COLORS[s.semantic] ?? "#3d8bfd"}
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              ))}
            </LineChart>
          )}
        </ResponsiveContainer>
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
