"use client";

import React from "react";
import { Card } from "@/components/ui/Card";
import { Typography } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { ArrowLeft } from "lucide-react";
import { t } from "@/locales";
import type { CanvasBlock } from "@/lib/canvas/blocks";

interface Props {
  block: Extract<CanvasBlock, { type: "undo_receipt" }>;
  onViewInCrm?: () => void;
}

export function UndoReceiptSurface({ block, onViewInCrm }: Props) {
  return (
    <Card padding="md">
      <div className="mb-4 flex items-center gap-3">
        <div className="bg-green-soft flex h-10 w-10 items-center justify-center rounded-full">
          <ArrowLeft className="h-5 w-5 text-semantic-green" aria-hidden="true" />
        </div>
        <div>
          <Typography variant="card-title">{block.title}</Typography>
          <div className="flex items-center gap-2">
            <Badge variant="positive">{block.entityType}</Badge>
            <Typography variant="caption">{block.entityLabel}</Typography>
          </div>
        </div>
      </div>

      <div className="mb-4 overflow-x-auto rounded-lg border border-border">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border">
              {[
                t("canvas.field"),
                t("canvas.updatedValue"),
                t("canvas.restoredValue"),
              ].map((label) => (
                <th
                  key={label}
                  className="px-3 py-2 text-left text-[12px] font-medium text-text-secondary"
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.restoredFields.map((field) => (
              <tr key={field.label} className="border-b border-border last:border-0">
                <td className="px-3 py-2 text-[13px] text-text-primary">{field.label}</td>
                <td className="px-3 py-2 text-[13px] text-text-tertiary">{field.from}</td>
                <td className="px-3 py-2 text-[13px] font-medium text-text-primary">
                  {field.restoredTo}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Typography variant="caption" className="mb-2 block text-text-tertiary">
        {t("canvas.restoredAt", {
          time: new Date(block.restoredAt).toLocaleString("en-US"),
        })}{" "}
        - {t("canvas.versionLabel", { version: block.restoredVersion })}
      </Typography>

      <Typography
        variant="caption"
        className="mb-4 block font-medium text-text-secondary"
      >
        {t("canvas.undoRevertedNotice")}
      </Typography>

      {onViewInCrm && (
        <Button variant="secondary" size="sm" onClick={onViewInCrm}>
          {t("common.openInCrm")}
        </Button>
      )}
    </Card>
  );
}
