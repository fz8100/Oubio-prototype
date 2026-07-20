"use client";

import React from "react";
import { Typography } from "@/components/ui/Typography";
import { Badge } from "@/components/ui/Badge";
import type { CanvasDocument } from "@/lib/canvas/schema";
import { t } from "@/locales";

interface Props {
  doc: CanvasDocument;
}

const statusVariant: Record<
  string,
  "positive" | "warning" | "danger" | "info" | "neutral"
> = {
  SUCCESS: "positive",
  ERROR: "danger",
  AWAITING_CONFIRMATION: "warning",
  AWAITING_INPUT: "info",
  REVIEW_REQUIRED: "warning",
  READY: "neutral",
};

export function CanvasSurfaceHeader({ doc }: Props) {
  return (
    <div className="mb-4 flex flex-col gap-1">
      {doc.requestLabel && (
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-medium text-accent">
            {t("canvas.requestLabel")}
          </span>
          <Typography variant="caption">{doc.requestLabel}</Typography>
        </div>
      )}
      <div className="flex items-center justify-between">
        <div>
          <Typography variant="section-title">{doc.title}</Typography>
          {doc.subtitle && <Typography variant="body-small">{doc.subtitle}</Typography>}
        </div>
        <Badge variant={statusVariant[doc.status] ?? "neutral"}>{doc.status}</Badge>
      </div>
      <Typography variant="caption" className="text-text-tertiary">
        {new Date(doc.generatedAt).toLocaleTimeString("en-US", {
          timeZone: "UTC",
        })}
      </Typography>
    </div>
  );
}
