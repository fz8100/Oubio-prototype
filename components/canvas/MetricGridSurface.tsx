"use client";

import React from "react";
import { MetricCard } from "@/components/crm/MetricCard";
import type { CanvasBlock } from "@/lib/canvas/blocks";

interface Props {
  block: Extract<CanvasBlock, { type: "metric_grid" }>;
}

export function MetricGridSurface({ block }: Props) {
  const columnsClass = {
    2: "lg:grid-cols-2",
    3: "lg:grid-cols-3",
    4: "lg:grid-cols-4",
  }[block.columns];

  return (
    <div className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${columnsClass}`}>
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
