"use client";

import React from "react";
import { Card } from "@/components/ui/Card";
import { Typography } from "@/components/ui/Typography";
import { HelpCircle } from "lucide-react";
import type { CanvasBlock } from "@/lib/canvas/blocks";
import { t } from "@/locales";

interface Props {
  block: Extract<CanvasBlock, { type: "unsupported" }>;
}

export function UnsupportedSurface({ block }: Props) {
  return (
    <Card padding="lg" className="mx-auto max-w-lg text-center">
      <div className="mb-4 flex justify-center text-text-tertiary">
        <HelpCircle className="h-10 w-10" />
      </div>
      <Typography variant="card-title" className="mb-2">
        {block.title}
      </Typography>
      <Typography variant="body-small" className="mb-4">
        {block.explanation}
      </Typography>
      {block.examples.length > 0 && (
        <div className="mb-4 text-left">
          <Typography variant="caption" className="mb-2 block font-medium">
            {t("canvas.tryExamples")}
          </Typography>
          <ul className="list-inside list-disc space-y-1">
            {block.examples.map((ex, i) => (
              <li key={i}>
                <Typography variant="body-small" as="span">
                  {ex}
                </Typography>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Typography variant="caption">{block.recoveryLabel}</Typography>
    </Card>
  );
}
