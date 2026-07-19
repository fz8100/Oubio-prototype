"use client";

import React from "react";
import { Typography } from "@/components/ui/Typography";
import { ListOrdered, BarChart3, FilePlus, ShieldCheck } from "lucide-react";
import type { CanvasBlock } from "@/lib/canvas/blocks";

interface Props {
  block: Extract<CanvasBlock, { type: "empty_state" }>;
  onTaskClick?: (command: string) => void;
}

const iconMap: Record<string, React.ReactNode> = {
  table: <ListOrdered className="h-5 w-5" />,
  chart: <BarChart3 className="h-5 w-5" />,
  form: <FilePlus className="h-5 w-5" />,
  action: <ShieldCheck className="h-5 w-5" />,
};

export function EmptyStateSurface({ block, onTaskClick }: Props) {
  return (
    <div className="flex flex-col items-center py-12 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-accent-soft">
        <span className="text-xl font-bold text-accent">O</span>
      </div>
      <Typography variant="card-title" className="mb-2">
        {block.title}
      </Typography>
      <Typography variant="body-small" className="mb-8 max-w-md">
        {block.description}
      </Typography>
      <div className="grid w-full max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2">
        {block.tasks.map((task, i) => (
          <button
            key={i}
            onClick={() => onTaskClick?.(task.command)}
            className="focus-visible:ring-accent/50 flex items-start gap-4 rounded-lg border border-border bg-surface p-4 text-left transition-all hover:border-border-strong hover:shadow-sm focus-visible:outline-none focus-visible:ring-2"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-subtle text-text-secondary">
              {iconMap[task.icon] ?? null}
            </div>
            <div>
              <Typography variant="body" className="font-medium">
                {task.label}
              </Typography>
              <Typography variant="caption">{task.description}</Typography>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
