"use client";

import React, { useEffect, useRef, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Typography } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { AlertTriangle } from "lucide-react";
import { t } from "@/locales";
import type { CanvasBlock } from "@/lib/canvas/blocks";

interface Props {
  block: Extract<CanvasBlock, { type: "delete_confirmation" }>;
  onConfirm?: () => void;
  onCancel?: () => void;
  loading?: boolean;
}

export function DeleteConfirmationSurface({
  block,
  onConfirm,
  onCancel,
  loading,
}: Props) {
  const [acknowledged, setAcknowledged] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus();
  }, [block.id]);

  return (
    <Card padding="md" className="border-semantic-red/30">
      <div className="mb-4 flex items-center gap-3">
        <div className="bg-red-soft flex h-10 w-10 items-center justify-center rounded-full">
          <AlertTriangle className="h-5 w-5 text-semantic-red" />
        </div>
        <div>
          <Typography variant="card-title" className="text-semantic-red">
            {block.title}
          </Typography>
          <Typography variant="body-small">{block.warning}</Typography>
        </div>
      </div>

      <div className="mb-4 rounded-lg border border-border bg-surface-subtle p-4">
        <Typography variant="caption" className="mb-2 block font-medium">
          {block.entityType}
        </Typography>
        {block.summaryFields.map((f) => (
          <div key={f.label} className="flex justify-between py-1 text-[13px]">
            <span className="text-text-secondary">{f.label}</span>
            <span className="font-medium text-text-primary">{f.value}</span>
          </div>
        ))}
      </div>

      <div className="mb-4">
        <Checkbox
          label={block.acknowledgementLabel}
          checked={acknowledged}
          onChange={(e) => setAcknowledged(e.target.checked)}
        />
      </div>

      <Typography variant="caption" className="mb-4 block text-text-tertiary">
        {t("canvas.confirmationExpires")}
      </Typography>

      <div className="flex items-center gap-3">
        <Button
          ref={cancelRef}
          variant="secondary"
          size="md"
          onClick={onCancel}
          disabled={loading}
        >
          {block.cancelLabel}
        </Button>
        <Button
          variant="destructive"
          size="md"
          disabled={!acknowledged || loading}
          loading={loading}
          onClick={onConfirm}
        >
          {block.confirmLabel}
        </Button>
      </div>
    </Card>
  );
}
