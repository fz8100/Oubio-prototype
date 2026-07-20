"use client";

import React from "react";
import { Card } from "@/components/ui/Card";
import { Typography } from "@/components/ui/Typography";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { CheckCircle2 } from "lucide-react";
import { t } from "@/locales";
import type { CanvasBlock } from "@/lib/canvas/blocks";

interface Props {
  block: Extract<CanvasBlock, { type: "change_receipt" }>;
  onUndo?: () => void;
  onViewInCrm?: () => void;
}

export function ChangeReceiptSurface({ block, onUndo, onViewInCrm }: Props) {
  return (
    <Card padding="md">
      <div className="mb-4 flex items-center gap-3">
        <div className="bg-green-soft flex h-10 w-10 items-center justify-center rounded-full">
          <CheckCircle2 className="h-5 w-5 text-semantic-green" />
        </div>
        <div>
          <Typography variant="card-title">{block.title}</Typography>
          <div className="flex items-center gap-2">
            <Badge variant="positive">{block.entityType}</Badge>
            <Typography variant="caption">{block.entityLabel}</Typography>
          </div>
        </div>
      </div>

      {block.fields.length > 0 && (
        <div className="mb-4 rounded-lg border border-border">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                <th className="px-3 py-2 text-left text-[12px] font-medium text-text-secondary">
                  {t("canvas.field")}
                </th>
                <th className="px-3 py-2 text-left text-[12px] font-medium text-text-secondary">
                  {t("canvas.before")}
                </th>
                <th className="px-3 py-2 text-left text-[12px] font-medium text-text-secondary">
                  {t("canvas.after")}
                </th>
              </tr>
            </thead>
            <tbody>
              {block.fields.map((f, i) => (
                <tr key={i} className="border-b border-border last:border-0">
                  <td className="px-3 py-2 text-[13px] text-text-primary">{f.label}</td>
                  <td className="px-3 py-2 text-[13px] text-text-tertiary">{f.before}</td>
                  <td className="px-3 py-2 text-[13px] font-medium text-text-primary">
                    {f.after}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {block.metadata.length > 0 && (
        <dl className="mb-4 grid gap-2 rounded-lg bg-surface-subtle p-3 sm:grid-cols-2">
          {block.metadata.map((item) => (
            <div key={item.label}>
              <Typography variant="caption" as="dt">
                {item.label}
              </Typography>
              <Typography variant="body-small" as="dd" className="font-medium">
                {item.value}
              </Typography>
            </div>
          ))}
        </dl>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {block.undoAvailable && onUndo && (
          <Button variant="secondary" size="sm" onClick={onUndo}>
            {t("canvas.undoAction")}
          </Button>
        )}
        {onViewInCrm && (
          <Button variant="ghost" size="sm" onClick={onViewInCrm}>
            {t("common.openInCrm")}
          </Button>
        )}
      </div>
    </Card>
  );
}
