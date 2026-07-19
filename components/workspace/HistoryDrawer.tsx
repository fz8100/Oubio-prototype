"use client";

import React from "react";
import { Typography } from "@/components/ui/Typography";
import { t } from "@/locales";

interface HistoryDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function HistoryDrawer({ open, onClose }: HistoryDrawerProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-black/20 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="flex h-full w-[420px] flex-col bg-surface shadow-popover"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <Typography variant="card-title">{t("history.title")}</Typography>
            <Typography variant="caption">{t("history.subtitle")}</Typography>
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-1.5 text-text-tertiary transition-colors hover:bg-surface-subtle hover:text-text-primary"
            aria-label={t("common.close")}
          >
            ✕
          </button>
        </div>

        {/* Empty state */}
        <div className="flex flex-1 items-center justify-center">
          <Typography variant="body-small" className="text-text-tertiary">
            {t("history.noActions")}
          </Typography>
        </div>
      </div>
    </div>
  );
}
