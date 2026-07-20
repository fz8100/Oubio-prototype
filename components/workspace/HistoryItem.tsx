"use client";

import React from "react";
import {
  CheckCircle2,
  ArrowLeftRight,
  Plus,
  Trash2,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { Badge } from "@/components/ui/Badge";
import { t } from "@/locales";
import type { HistoryDisplayItem } from "@/lib/history/format";

export interface HistoryItemProps {
  item: HistoryDisplayItem;
  selected: boolean;
  expanded: boolean;
  onSelect: (item: HistoryDisplayItem) => void;
  onToggleExpand: (item: HistoryDisplayItem) => void;
  onViewInCanvas: (item: HistoryDisplayItem) => void;
  onUndo: (item: HistoryDisplayItem) => void;
}

const ICONS = {
  update: ArrowLeftRight,
  create: Plus,
  delete: Trash2,
};

const STATUS_VARIANT: Record<
  HistoryDisplayItem["statusVariant"],
  "positive" | "warning" | "danger" | "neutral"
> = {
  positive: "positive",
  warning: "warning",
  danger: "danger",
  neutral: "neutral",
};

export function HistoryItem({
  item,
  selected,
  expanded,
  onSelect,
  onToggleExpand,
  onViewInCanvas,
  onUndo,
}: HistoryItemProps) {
  const Icon = ICONS[item.icon];

  return (
    <li className="rounded-lg border border-border bg-surface">
      <div className="flex w-full items-start gap-3 p-3">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
            item.statusVariant === "positive"
              ? "bg-green-soft text-semantic-green"
              : item.statusVariant === "warning"
                ? "bg-orange-soft text-semantic-orange"
                : item.statusVariant === "danger"
                  ? "bg-red-soft text-semantic-red"
                  : "bg-surface-subtle text-text-secondary"
          }`}
          aria-hidden="true"
        >
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1 text-left">
          <div className="flex items-start justify-between gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onSelect(item)}
              aria-pressed={selected}
              aria-label={t("history.itemLabel", {
                title: item.title,
                entity: item.entityLabel,
              })}
              className="h-auto min-h-0 flex-1 justify-start p-0 text-left"
            >
              <span className="min-w-0">
                <Typography
                  variant="body"
                  as="span"
                  className="block truncate font-medium"
                >
                  {item.title}
                </Typography>
                <Typography
                  variant="caption"
                  as="span"
                  className="block truncate text-text-secondary"
                >
                  {item.entityLabel} - {item.diffSummary}
                </Typography>
              </span>
            </Button>
            <Badge variant={STATUS_VARIANT[item.statusVariant]}>{item.statusLabel}</Badge>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-text-secondary">
            <Typography variant="caption" as="span">
              {item.createdAtLabel}
            </Typography>
            <Button
              variant="link"
              size="sm"
              onClick={() => onToggleExpand(item)}
              aria-expanded={expanded}
              aria-controls={`history-details-${item.id}`}
              className="px-0"
            >
              {expanded ? (
                <>
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("canvas.showFewer")}
                </>
              ) : (
                <>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("common.learnMore")}
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-border px-3 py-2">
        {item.tabFilter === "review" ? (
          <>
            <Button variant="secondary" size="sm" disabled aria-disabled="true">
              {t("history.undo")}
            </Button>
            <Typography variant="caption" className="text-text-secondary">
              {t("canvas.reviewRequired")}
            </Typography>
          </>
        ) : item.canUndoNow ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onUndo(item)}
            disabled={!item.undoAvailable}
          >
            {t("history.undo")}
          </Button>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            disabled
            aria-disabled="true"
            title={item.undoDisabledReason ?? t("history.undoUnavailableExplanation")}
          >
            {t("history.undo")}
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={() => onViewInCanvas(item)}>
          {item.tabFilter === "review"
            ? t("canvas.reviewInCanvas")
            : t("history.viewInCanvas")}
        </Button>
      </div>

      {expanded && (
        <section
          id={`history-details-${item.id}`}
          aria-labelledby={`history-${item.id}-title`}
          className="overflow-x-hidden border-t border-border bg-surface-subtle px-3 py-3"
        >
          <h3 id={`history-${item.id}-title`} className="sr-only">
            {item.title}
          </h3>
          <dl className="grid grid-cols-1 gap-2 text-[13px] sm:grid-cols-2">
            <div>
              <Typography variant="caption" as="dt">
                {t("history.itemActionLabel")}
              </Typography>
              <Typography variant="body-small" as="dd">
                {item.detail.actionTypeLabel}
              </Typography>
            </div>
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
                {t("history.actionTimestamp")}
              </Typography>
              <Typography variant="body-small" as="dd">
                {item.detail.timestampLabel}
              </Typography>
            </div>
            <div>
              <Typography variant="caption" as="dt">
                {t("history.actionId")}
              </Typography>
              <Typography variant="body-small" as="dd">
                {item.detail.actionIdLabel}
              </Typography>
            </div>
            <div>
              <Typography variant="caption" as="dt">
                {t("history.versionAtExecution")}
              </Typography>
              <Typography variant="body-small" as="dd">
                {item.detail.versionLabel}
              </Typography>
            </div>
            <div>
              <Typography variant="caption" as="dt">
                {t("history.undoStatus")}
              </Typography>
              <Typography variant="body-small" as="dd">
                {item.detail.undoStatusLabel}
              </Typography>
            </div>
          </dl>
          {item.detail.affectedFields.length > 0 && (
            <div className="mt-3">
              <Typography variant="caption" className="font-medium">
                {t("history.affectedFields")}
              </Typography>
              <ul className="mt-1 space-y-1">
                {item.detail.affectedFields.map((field) => (
                  <li
                    key={field.label}
                    className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-surface px-2 py-1 text-[13px]"
                  >
                    <span className="font-medium text-text-primary">{field.label}</span>
                    <span className="text-text-tertiary line-through">
                      {field.before}
                    </span>
                    <span aria-hidden="true" className="text-text-tertiary">
                      →
                    </span>
                    <span className="font-medium text-text-primary">{field.after}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="mt-3">
            <Typography variant="caption" className="font-medium">
              {t("history.originalRequest")}
            </Typography>
            <Typography variant="body-small" className="mt-1">
              {item.command}
            </Typography>
          </div>
          {item.undoAvailable === false && item.undoDisabledReason && (
            <div className="mt-3 flex items-start gap-2 rounded-md border border-border bg-surface px-2 py-2 text-[13px] text-text-secondary">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 text-semantic-green"
                aria-hidden="true"
              />
              <span>{item.undoDisabledReason}</span>
            </div>
          )}
        </section>
      )}
    </li>
  );
}
