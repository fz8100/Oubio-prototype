"use client";

import React from "react";
import { Typography } from "@/components/ui/Typography";
import { ListOrdered, BarChart3, FilePlus, ShieldCheck } from "lucide-react";
import type { CanvasBlock } from "@/lib/canvas/blocks";
import { Button } from "@/components/ui/Button";
import { OubioLogo } from "@/components/brand/OubioLogo";

interface Props {
  block: Extract<CanvasBlock, { type: "empty_state" }>;
  onTaskClick?: (command: string) => void;
  disabled?: boolean;
}

const iconMap: Record<string, React.ReactNode> = {
  table: <ListOrdered className="h-5 w-5" />,
  chart: <BarChart3 className="h-5 w-5" />,
  form: <FilePlus className="h-5 w-5" />,
  action: <ShieldCheck className="h-5 w-5" />,
};

export function EmptyStateSurface({ block, onTaskClick, disabled }: Props) {
  return (
    <div className="flex flex-col items-center py-12 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center">
        <OubioLogo size={44} title="Oubio" />
      </div>
      <Typography variant="card-title" className="mb-2">
        {block.title}
      </Typography>
      <Typography variant="body-small" className="mb-8 max-w-md">
        {block.description}
      </Typography>
      <div className="grid w-full max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2">
        {block.tasks.map((task, i) => (
          <Button
            key={i}
            variant="secondary"
            onClick={() => onTaskClick?.(task.command)}
            disabled={disabled}
            className="h-auto min-h-24 justify-start rounded-lg p-4 text-left"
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
          </Button>
        ))}
      </div>
    </div>
  );
}
