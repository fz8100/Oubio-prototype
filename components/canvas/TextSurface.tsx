"use client";

import React from "react";
import { Card } from "@/components/ui/Card";
import { Typography } from "@/components/ui/Typography";
import type { CanvasBlock } from "@/lib/canvas/blocks";
import { Markdown } from "./Markdown";

interface Props {
  block: Extract<CanvasBlock, { type: "text" }>;
}

const toneBorderClasses: Record<string, string> = {
  neutral: "border-l-border",
  positive: "border-l-semantic-green",
  warning: "border-l-semantic-orange",
  danger: "border-l-semantic-red",
};

export function TextSurface({ block }: Props) {
  const tone = block.tone ?? "neutral";
  const borderClass = toneBorderClasses[tone] ?? toneBorderClasses.neutral;

  return (
    <Card padding="lg" className={`mx-auto max-w-lg border-l-4 ${borderClass}`}>
      {block.title && (
        <Typography variant="card-title" className="mb-2">
          {block.title}
        </Typography>
      )}
      <div className="text-sm leading-relaxed text-text-secondary">
        <Markdown text={block.body} />
      </div>
    </Card>
  );
}
