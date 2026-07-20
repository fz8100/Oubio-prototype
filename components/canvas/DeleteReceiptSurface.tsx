"use client";

import React from "react";
import { Card } from "@/components/ui/Card";
import { Typography } from "@/components/ui/Typography";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Trash2 } from "lucide-react";
import { t } from "@/locales";
import type { CanvasBlock } from "@/lib/canvas/blocks";

interface Props {
  block: Extract<CanvasBlock, { type: "delete_receipt" }>;
  onViewInCrm?: () => void;
  onUndo?: () => void;
}

export function DeleteReceiptSurface({ block, onViewInCrm, onUndo }: Props) {
  return (
    <Card padding="md">
      <div className="mb-4 flex items-center gap-3">
        <div className="bg-red-soft flex h-10 w-10 items-center justify-center rounded-full">
          <Trash2 className="h-5 w-5 text-semantic-red" />
        </div>
        <div>
          <Typography variant="card-title">{block.title}</Typography>
          <div className="flex items-center gap-2">
            <Badge variant="danger">{block.entityType}</Badge>
            <Typography variant="caption">{block.entityLabel}</Typography>
          </div>
        </div>
      </div>

      <Typography variant="body-small" className="mb-4">
        {block.prototypeNotice}
      </Typography>

      <div className="mb-4 rounded-lg border border-border">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border">
              <th className="px-3 py-2 text-left text-[12px] font-medium text-text-secondary">
                {t("canvas.field")}
              </th>
              <th className="px-3 py-2 text-left text-[12px] font-medium text-text-secondary">
                {t("canvas.valueAtDeletion")}
              </th>
            </tr>
          </thead>
          <tbody>
            {block.summaryFields.map((f, i) => (
              <tr key={i} className="border-b border-border last:border-0">
                <td className="px-3 py-2 text-[13px] text-text-primary">{f.label}</td>
                <td className="px-3 py-2 text-[13px] text-text-tertiary">{f.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center gap-3">
        {block.undoAvailable && onUndo && (
          <Button variant="secondary" size="sm" onClick={onUndo}>
            {t("canvas.undoAction")}
          </Button>
        )}
        {onViewInCrm && (
          <Button variant="secondary" size="sm" onClick={onViewInCrm}>
            {t("common.openInCrm")}
          </Button>
        )}
      </div>
    </Card>
  );
}
