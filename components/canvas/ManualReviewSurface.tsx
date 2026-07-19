"use client";

import React from "react";
import { Card } from "@/components/ui/Card";
import { Typography } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { AlertTriangle } from "lucide-react";
import { t } from "@/locales";
import type { CanvasBlock } from "@/lib/canvas/blocks";

interface Props {
  block: Extract<CanvasBlock, { type: "manual_review" }>;
  onViewInCrm?: () => void;
}

export function ManualReviewSurface({ block, onViewInCrm }: Props) {
  return (
    <Card padding="md" className="border-orange-soft">
      <div className="mb-4 flex items-center gap-3">
        <div className="bg-orange-soft flex h-10 w-10 items-center justify-center rounded-full">
          <AlertTriangle className="h-5 w-5 text-semantic-orange" />
        </div>
        <div>
          <Typography variant="card-title">{block.title}</Typography>
          <Typography variant="body-small">{block.explanation}</Typography>
        </div>
      </div>

      <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-3">
        <ComparisonColumn
          title={t("canvas.beforeOubio")}
          rows={block.comparison.beforeOubio}
        />
        <ComparisonColumn
          title={t("canvas.afterOubio")}
          rows={block.comparison.afterOubio}
        />
        <ComparisonColumn
          title={t("canvas.currentCrm")}
          rows={block.comparison.currentRecord}
        />
      </div>

      {block.changedAfterAction.length > 0 && (
        <div className="border-orange-soft bg-orange-soft/30 mb-4 rounded-lg border p-3">
          <Typography variant="caption" className="mb-2 font-medium text-semantic-orange">
            Changed after Oubio action
          </Typography>
          {block.changedAfterAction.map((c, i) => (
            <div key={i} className="flex gap-3 py-1 text-[13px]">
              <span className="w-24 font-medium text-text-primary">{c.field}</span>
              <span className="text-text-tertiary line-through">{c.oubioValue}</span>
              <span className="font-medium text-semantic-orange">→ {c.currentValue}</span>
            </div>
          ))}
        </div>
      )}

      {onViewInCrm && (
        <Button variant="secondary" size="sm" onClick={onViewInCrm}>
          {t("common.openInCrm")}
        </Button>
      )}
    </Card>
  );
}

function ComparisonColumn({
  title,
  rows,
}: {
  title: string;
  rows: Array<{ label: string; value: string }>;
}) {
  return (
    <div className="rounded-md border border-border p-3">
      <Typography variant="caption" className="mb-2 block font-medium">
        {title}
      </Typography>
      {rows.map((r) => (
        <div key={r.label} className="flex justify-between py-0.5 text-[13px]">
          <span className="text-text-secondary">{r.label}</span>
          <span className="font-medium text-text-primary">{r.value}</span>
        </div>
      ))}
    </div>
  );
}
