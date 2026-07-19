"use client";

import React from "react";
import { Badge } from "@/components/ui/Badge";

const statusVariantMap: Record<
  string,
  "positive" | "warning" | "danger" | "info" | "neutral"
> = {
  Active: "positive",
  Paid: "positive",
  "At Risk": "warning",
  Overdue: "danger",
  Pending: "info",
  Lead: "neutral",
  Draft: "neutral",
  Churned: "danger",
};

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export function StatusBadge({ status, className = "" }: StatusBadgeProps) {
  const variant = statusVariantMap[status] ?? "neutral";
  return (
    <Badge variant={variant} className={className}>
      {status}
    </Badge>
  );
}
