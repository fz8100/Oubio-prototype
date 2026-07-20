"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertCircle, Inbox, Loader2 } from "lucide-react";
import { Dialog } from "@/components/ui/Dialog";
import { Typography } from "@/components/ui/Typography";
import { Tabs } from "@/components/ui/Tabs";
import { Button } from "@/components/ui/Button";
import { t } from "@/locales";
import {
  buildCounts,
  toDisplayItem,
  type HistoryDisplayItem,
  type HistoryFilter,
} from "@/lib/history/format";
import type { ActionLogListEntry } from "@/lib/queries/history";
import { HistoryItem } from "./HistoryItem";

export interface HistoryDrawerProps {
  open: boolean;
  onClose: () => void;
  returnFocusRef: React.RefObject<HTMLButtonElement | null>;
  entries: ActionLogListEntry[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onViewInCanvas: (item: HistoryDisplayItem) => void;
  onUndo: (item: HistoryDisplayItem) => void;
  onAfterAction: () => void;
}

export function HistoryDrawer({
  open,
  onClose,
  returnFocusRef,
  entries,
  loading,
  error,
  onRetry,
  onViewInCanvas,
  onUndo,
  onAfterAction,
}: HistoryDrawerProps) {
  const [activeTab, setActiveTab] = useState<HistoryFilter>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setExpandedId(null);
      setSelectedId(null);
      setActiveTab("all");
    }
  }, [open]);

  const items = useMemo(
    () => entries.filter((entry) => matchesTab(entry, activeTab)),
    [entries, activeTab],
  );

  const counts = useMemo(() => buildCounts(entries), [entries]);

  const handleViewInCanvas = (item: HistoryDisplayItem) => {
    onViewInCanvas(item);
    onAfterAction();
    onClose();
  };

  const handleUndo = (item: HistoryDisplayItem) => {
    onUndo(item);
    onAfterAction();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t("history.title")}
      description={t("history.subtitle")}
      closeLabel={t("common.close")}
      width="w-full max-w-[440px]"
      position="right"
      restoreFocusRef={returnFocusRef}
    >
      <div className="flex flex-col gap-3 overflow-x-hidden">
        <Tabs
          label={t("history.tabsLabel")}
          activeTab={activeTab}
          onChange={(next) => setActiveTab(next as HistoryFilter)}
          tabs={[
            {
              id: "all",
              label: t("history.tabAll"),
              badge: counts.all,
              content: (
                <ListBody
                  items={items}
                  loading={loading}
                  error={error}
                  onRetry={onRetry}
                  selectedId={selectedId}
                  expandedId={expandedId}
                  onSelect={setSelectedId}
                  onToggleExpand={setExpandedId}
                  onViewInCanvas={handleViewInCanvas}
                  onUndo={handleUndo}
                />
              ),
            },
            {
              id: "executed",
              label: t("history.tabExecuted"),
              badge: counts.executed,
              content: (
                <ListBody
                  items={items}
                  loading={loading}
                  error={error}
                  onRetry={onRetry}
                  selectedId={selectedId}
                  expandedId={expandedId}
                  onSelect={setSelectedId}
                  onToggleExpand={setExpandedId}
                  onViewInCanvas={handleViewInCanvas}
                  onUndo={handleUndo}
                />
              ),
            },
            {
              id: "reverted",
              label: t("history.tabUndone"),
              badge: counts.undone,
              content: (
                <ListBody
                  items={items}
                  loading={loading}
                  error={error}
                  onRetry={onRetry}
                  selectedId={selectedId}
                  expandedId={expandedId}
                  onSelect={setSelectedId}
                  onToggleExpand={setExpandedId}
                  onViewInCanvas={handleViewInCanvas}
                  onUndo={handleUndo}
                />
              ),
            },
            {
              id: "review",
              label: t("history.tabReviewRequired"),
              badge: counts.review,
              content: (
                <ListBody
                  items={items}
                  loading={loading}
                  error={error}
                  onRetry={onRetry}
                  selectedId={selectedId}
                  expandedId={expandedId}
                  onSelect={setSelectedId}
                  onToggleExpand={setExpandedId}
                  onViewInCanvas={handleViewInCanvas}
                  onUndo={handleUndo}
                />
              ),
            },
          ]}
        />
      </div>
    </Dialog>
  );
}

function matchesTab(entry: ActionLogListEntry, tab: HistoryFilter): boolean {
  if (tab === "all") return true;
  if (tab === "executed") return entry.status === "EXECUTED";
  if (tab === "reverted") return entry.status === "REVERTED";
  if (tab === "review") return entry.status === "REVERT_BLOCKED";
  return true;
}

interface ListBodyProps {
  items: ActionLogListEntry[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  selectedId: string | null;
  expandedId: string | null;
  onSelect: (id: string | null) => void;
  onToggleExpand: (id: string | null) => void;
  onViewInCanvas: (item: HistoryDisplayItem) => void;
  onUndo: (item: HistoryDisplayItem) => void;
}

function ListBody({
  items,
  loading,
  error,
  onRetry,
  selectedId,
  expandedId,
  onSelect,
  onToggleExpand,
  onViewInCanvas,
  onUndo,
}: ListBodyProps) {
  if (loading) {
    return (
      <div
        className="flex min-h-[200px] flex-col items-center justify-center gap-2 py-8 text-text-secondary"
        role="status"
        aria-live="polite"
      >
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
        <Typography variant="body-small">{t("history.loading")}</Typography>
      </div>
    );
  }
  if (error) {
    return (
      <div
        className="border-semantic-red/30 bg-red-soft/40 mt-3 flex flex-col items-start gap-3 rounded-md border p-3 text-text-secondary"
        role="alert"
      >
        <div className="flex items-start gap-2">
          <AlertCircle className="mt-0.5 h-4 w-4 text-semantic-red" aria-hidden="true" />
          <Typography variant="body-small">{t("history.loadError")}</Typography>
        </div>
        <Button variant="secondary" size="sm" onClick={onRetry}>
          {t("history.retry")}
        </Button>
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <div
        className="flex min-h-[200px] flex-col items-center justify-center gap-2 py-8 text-text-tertiary"
        role="status"
      >
        <Inbox className="h-6 w-6" aria-hidden="true" />
        <Typography variant="body-small">{t("history.noActions")}</Typography>
      </div>
    );
  }
  return (
    <ul className="mt-3 flex flex-col gap-2" aria-label={t("history.tabsLabel")}>
      {items.map((entry) => {
        const display = toDisplayItem(entry);
        return (
          <HistoryItem
            key={display.id}
            item={display}
            selected={selectedId === display.id}
            expanded={expandedId === display.id}
            onSelect={(item) => onSelect(item.id)}
            onToggleExpand={(item) =>
              onToggleExpand(item.id === expandedId ? null : item.id)
            }
            onViewInCanvas={onViewInCanvas}
            onUndo={onUndo}
          />
        );
      })}
    </ul>
  );
}
