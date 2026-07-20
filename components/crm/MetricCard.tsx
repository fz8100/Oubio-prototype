"use client";

import React from "react";
import { AreaChart, Area, ResponsiveContainer } from "recharts";
import { Card } from "@/components/ui/Card";
import { Typography } from "@/components/ui/Typography";
import {
  DollarSign,
  Clock,
  AlertTriangle,
  Building2,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";

const iconMap: Record<string, LucideIcon> = {
  dollar: DollarSign,
  clock: Clock,
  invoice: AlertTriangle,
  account: Building2,
  trend: TrendingUp,
};

interface SparklinePoint {
  value: number;
}

interface MetricCardProps {
  label: string;
  value: string;
  supportingText?: string;
  icon: string;
  semantic?: "neutral" | "positive" | "warning" | "danger" | "info";
  sparklineData?: SparklinePoint[];
}

const semanticIconBg: Record<string, string> = {
  neutral: "bg-surface-subtle text-text-secondary",
  positive: "bg-green-soft text-semantic-green",
  warning: "bg-orange-soft text-semantic-orange",
  danger: "bg-red-soft text-semantic-red",
  info: "bg-blue-soft text-semantic-blue",
};

export function MetricCard({
  label,
  value,
  supportingText,
  icon,
  semantic = "neutral",
  sparklineData,
}: MetricCardProps) {
  const IconComponent = iconMap[icon] ?? DollarSign;

  return (
    <Card padding="md" className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <Typography variant="label">{label}</Typography>
        <div
          className={`flex h-8 w-8 items-center justify-center rounded-lg ${semanticIconBg[semantic] ?? semanticIconBg.neutral}`}
        >
          <IconComponent className="h-4 w-4" />
        </div>
      </div>
      <Typography variant="metric-value">{value}</Typography>
      {supportingText && <Typography variant="caption">{supportingText}</Typography>}
      {sparklineData && sparklineData.length > 1 && (
        <div className="h-10 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={sparklineData}
              margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
            >
              <defs>
                <linearGradient id="sparklineGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.2} />
                  <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <Area
                type="monotone"
                dataKey="value"
                stroke="var(--accent)"
                strokeWidth={1.5}
                fill="url(#sparklineGrad)"
                dot={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
