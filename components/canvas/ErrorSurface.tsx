"use client";

import React from "react";
import { Card } from "@/components/ui/Card";
import { Typography } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { AlertCircle } from "lucide-react";
import type { CanvasBlock } from "@/lib/canvas/blocks";

interface Props {
  block: Extract<CanvasBlock, { type: "error" }>;
  onRetry?: () => void;
}

export function ErrorSurface({ block, onRetry }: Props) {
  return (
    <Card padding="lg" className="mx-auto max-w-lg">
      <div className="mb-4 flex items-center gap-3">
        <div className="bg-red-soft flex h-10 w-10 items-center justify-center rounded-full">
          <AlertCircle className="h-5 w-5 text-semantic-red" />
        </div>
        <div>
          <Typography variant="card-title">{block.title}</Typography>
          <Typography variant="caption" as="span">
            {block.code}
          </Typography>
        </div>
      </div>
      <Typography variant="body-small" className="mb-4">
        {block.explanation}
      </Typography>
      {block.retryable && onRetry && (
        <Button variant="primary" size="sm" onClick={onRetry}>
          {block.recoveryLabel}
        </Button>
      )}
      {!block.retryable && (
        <Typography variant="caption" className="text-text-tertiary">
          {block.recoveryLabel}
        </Typography>
      )}
    </Card>
  );
}
