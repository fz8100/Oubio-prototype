"use client";

import React from "react";
import { Typography } from "./Typography";

type BadgeVariant = "neutral" | "positive" | "warning" | "danger" | "info";

const variantStyles: Record<BadgeVariant, string> = {
  neutral: "bg-surface-subtle text-text-secondary border-border",
  positive: "bg-semantic-green-soft text-semantic-green border-semantic-green/20",
  warning: "bg-semantic-orange-soft text-semantic-orange border-semantic-orange/20",
  danger: "bg-semantic-red-soft text-semantic-red border-semantic-red/20",
  info: "bg-semantic-blue-soft text-semantic-blue border-semantic-blue/20",
};

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

export function Badge({ children, variant = "neutral", className = "" }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 ${variantStyles[variant]} ${className}`}
    >
      <Typography variant="caption" as="span" className="font-medium text-inherit">
        <Typography variant="caption" as="span" className="font-medium text-inherit">
          {children}
        </Typography>
      </Typography>
    </span>
  );
}
