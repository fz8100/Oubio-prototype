"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppShell } from "@/components/crm/AppShell";
import { TopBar } from "@/components/shell/TopBar";
import { HistoryDrawer } from "@/components/workspace/HistoryDrawer";
import { apiRequest } from "@/lib/api-client";
import {
  historyListDataSchema,
  type HistoryListData,
  type HistoryItemDto,
} from "@/app/api/oubio/history/schema";
import { historyCountDataSchema } from "@/app/api/oubio/history/count/schema";
import { actionSurfaceDataSchema } from "@/app/api/oubio/actions/[actionLogId]/surface/schema";
import { undoResponseDataSchema } from "@/app/api/oubio/undo/[actionLogId]/schema";
import { markOubioCachesDirty } from "@/lib/oubio-cache";
import type { ActionLogListEntry } from "@/lib/queries/history";
import type { HistoryDisplayItem } from "@/lib/history/format";
import { WorkspaceHistoryProvider } from "./history-context";

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [entries, setEntries] = useState<ActionLogListEntry[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const historyButtonRef = useRef<HTMLButtonElement>(null);
  const hasLoadedRef = useRef(false);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest("/api/oubio/history", historyListDataSchema, {
        method: "GET",
      });
      setEntries(toEntries(data));
      setCount(data.count);
      hasLoadedRef.current = true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "history-load-error");
      setEntries([]);
      setCount(0);
      hasLoadedRef.current = true;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (historyOpen && !loading && !hasLoadedRef.current && error === null) {
      void reload();
    }
  }, [historyOpen, loading, error, reload]);

  const refreshCount = useCallback(async () => {
    try {
      const data = await apiRequest("/api/oubio/history/count", historyCountDataSchema, {
        method: "GET",
      });
      setCount(data.count);
    } catch {
      // Count is non-critical; keep last known value.
    }
  }, []);

  useEffect(() => {
    void refreshCount();
  }, [refreshCount]);

  useEffect(() => {
    const handler = () => {
      void refreshCount();
      if (historyOpen) {
        void reload();
      }
    };
    window.addEventListener("oubio:history-changed", handler);
    return () => window.removeEventListener("oubio:history-changed", handler);
  }, [refreshCount, historyOpen, reload]);

  const handleOpenChange = (nextOpen: boolean) => {
    setHistoryOpen(nextOpen);
    if (!nextOpen) {
      hasLoadedRef.current = false;
    }
  };

  const handleViewInCanvas = useCallback(async (item: HistoryDisplayItem) => {
    try {
      const result = await apiRequest(
        `/api/oubio/actions/${encodeURIComponent(item.id)}/surface`,
        actionSurfaceDataSchema,
        { method: "GET" },
      );
      const document = result.document;
      window.dispatchEvent(new CustomEvent("oubio:replace-canvas", { detail: document }));
    } catch {
      // Surface unavailable; user can retry from the receipt.
    }
  }, []);

  const handleUndo = useCallback(async (item: HistoryDisplayItem) => {
    try {
      const result = await apiRequest(
        `/api/oubio/undo/${encodeURIComponent(item.id)}`,
        undoResponseDataSchema,
        { method: "POST" },
      );
      window.dispatchEvent(
        new CustomEvent("oubio:replace-canvas", { detail: result.document }),
      );
      window.dispatchEvent(new CustomEvent("oubio:history-changed"));
      if (result.undoResult) {
        window.dispatchEvent(
          new CustomEvent("oubio:invoice-updated", {
            detail: { invoiceId: result.undoResult.entityId },
          }),
        );
      }
      markOubioCachesDirty();
    } catch {
      // Undo/block failed; user can retry from History.
    }
  }, []);

  const handleAfterAction = useCallback(() => {
    void reload();
    void refreshCount();
  }, [reload, refreshCount]);

  return (
    <AppShell contentMode="workspace" topBar={<TopBar variant="workspace" />}>
      <WorkspaceHistoryProvider
        value={{
          open: historyOpen,
          setOpen: handleOpenChange,
          count,
          buttonRef: historyButtonRef,
          entries,
          loading,
          error,
          reload,
          viewInCanvas: handleViewInCanvas,
          undo: handleUndo,
          afterAction: handleAfterAction,
        }}
      >
        {children}
        <HistoryDrawer
          open={historyOpen}
          onClose={() => handleOpenChange(false)}
          returnFocusRef={historyButtonRef}
          entries={entries}
          loading={loading}
          error={error}
          onRetry={reload}
          onViewInCanvas={handleViewInCanvas}
          onUndo={handleUndo}
          onAfterAction={handleAfterAction}
        />
      </WorkspaceHistoryProvider>
    </AppShell>
  );
}

function toEntries(data: HistoryListData): ActionLogListEntry[] {
  return data.items.map((item: HistoryItemDto) => ({
    id: item.id,
    actionType: item.actionType,
    entityType: item.entityType,
    targetId: item.targetId,
    entityLabel: item.entityLabel,
    command: item.command,
    status: item.status,
    undoAvailable: item.undoAvailable,
    versionAtExecution: item.versionAtExecution,
    createdAt: item.createdAt,
    isUpdate: item.isUpdate,
    isCreate: item.isCreate,
    isDelete: item.isDelete,
    before:
      item.beforeStatus && item.beforeDueAt
        ? {
            invoiceNumber: item.entityLabel,
            status: item.beforeStatus,
            amountCents: item.beforeAmountCents ?? 0,
            description: item.beforeDescription ?? "",
            issuedAt: "",
            dueAt: item.beforeDueAt,
            version: item.versionAtExecution ?? 1,
          }
        : null,
    after:
      item.afterStatus && item.afterDueAt
        ? {
            invoiceNumber: item.afterInvoiceNumber ?? item.entityLabel,
            status: item.afterStatus,
            amountCents: item.afterAmountCents ?? 0,
            description: item.afterDescription ?? "",
            issuedAt: item.afterIssuedAt ?? "",
            dueAt: item.afterDueAt,
            version: item.versionAtExecution ?? 1,
          }
        : null,
  }));
}
