"use client";

import React from "react";
import { MetricCard } from "@/components/crm/MetricCard";
import type { CanvasBlock } from "@/lib/canvas/blocks";

interface Props {
  block: Extract<CanvasBlock, { type: "metric_grid" }>;
}

export function MetricGridSurface({ block }: Props) {
  return (
    <div
      className={`grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-${Math.min(block.columns, 4)}`}
    >
      {block.metrics.map((m) => (
        <MetricCard
          key={`${block.id}-${m.label}`}
          label={m.label}
          value={m.value}
          supportingText={m.supportingText}
          icon={m.icon}
          semantic={m.semantic}
        />
      ))}
    </div>
  );
}
