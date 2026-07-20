"use client";

import React from "react";
import { Typography } from "@/components/ui/Typography";
import { t } from "@/locales";
import type { HistoryDisplayItem } from "@/lib/history/format";

/**
 * HistoryDetails is retained for compatibility with the previous History
 * shell layout; the actual details now live inside each HistoryItem
 * (see `components/workspace/HistoryItem.tsx`).
 */
export function HistoryDetails({ item }: { item: HistoryDisplayItem }) {
  return (
    <section
      aria-labelledby={`history-${item.id}-title`}
      className="rounded-lg bg-surface-subtle p-4"
    >
      <Typography id={`history-${item.id}-title`} variant="card-title">
        {item.title}
      </Typography>
      <dl className="mt-3 grid gap-2">
        <div>
          <Typography variant="caption" as="dt">
            {t("history.entity")}
          </Typography>
          <Typography variant="body-small" as="dd">
            {item.entityLabel}
          </Typography>
        </div>
        <div>
          <Typography variant="caption" as="dt">
            {t("common.status")}
          </Typography>
          <Typography variant="body-small" as="dd">
            {item.detail.statusLabel}
          </Typography>
        </div>
      </dl>
    </section>
  );
}
