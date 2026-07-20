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
          <AlertTriangle className="h-5 w-5 text-semantic-orange" aria-hidden="true" />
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
        <div className="border-orange-soft bg-orange-soft/20 mb-4 rounded-lg border-2 p-4">
          <div className="mb-3 flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-semantic-orange text-xs font-bold text-white">
              !
            </div>
            <Typography variant="body" className="font-semibold text-semantic-orange">
              {t("canvas.changedAfterAction")}
            </Typography>
          </div>
          {block.changedAfterAction.map((change) => (
            <div
              key={change.field}
              className="border-orange-soft/50 mb-2 rounded-md border bg-white/40 px-3 py-2 last:mb-0"
            >
              <Typography variant="body-small" as="span" className="block font-semibold">
                {change.field}
              </Typography>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <Typography
                  variant="body-small"
                  as="span"
                  className="text-text-tertiary line-through"
                >
                  {change.oubioValue}
                </Typography>
                <Typography
                  variant="caption"
                  as="span"
                  className="text-text-tertiary"
                  aria-hidden="true"
                >
                  →
                </Typography>
                <Typography
                  variant="body-small"
                  as="span"
                  className="bg-semantic-orange/10 rounded-md px-2 py-0.5 font-bold text-semantic-orange"
                >
                  {change.currentValue}
                </Typography>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mb-4 text-[12px] text-text-tertiary">
        {t("canvas.undoBlockedVersionInfo", {
          expected: block.expectedVersion,
          current: block.currentVersion,
        })}
      </div>

      {onViewInCrm && (
        <Button variant="secondary" size="sm" onClick={onViewInCrm}>
          {t("canvas.openInCrmAction")}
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
      {rows.map((row) => (
        <div key={row.label} className="flex justify-between py-0.5">
          <Typography variant="body-small" as="span">
            {row.label}
          </Typography>
          <Typography variant="body-small" as="span" className="font-medium">
            {row.value}
          </Typography>
        </div>
      ))}
    </div>
  );
}
