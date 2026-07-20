"use client";

import React, { createContext, useContext } from "react";
import type { HistoryDisplayItem } from "@/lib/history/format";
import type { ActionLogListEntry } from "@/lib/queries/history";

export interface WorkspaceHistoryContextValue {
  open: boolean;
  setOpen: (next: boolean) => void;
  count: number;
  buttonRef: React.RefObject<HTMLButtonElement | null>;
  entries: ActionLogListEntry[];
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  viewInCanvas: (item: HistoryDisplayItem) => Promise<void>;
  undo: (item: HistoryDisplayItem) => Promise<void>;
  afterAction: () => void;
}

const WorkspaceHistoryContext = createContext<WorkspaceHistoryContextValue | null>(null);

export function WorkspaceHistoryProvider({
  value,
  children,
}: {
  value: WorkspaceHistoryContextValue;
  children: React.ReactNode;
}) {
  return (
    <WorkspaceHistoryContext.Provider value={value}>
      {children}
    </WorkspaceHistoryContext.Provider>
  );
}

export function useWorkspaceHistory(): WorkspaceHistoryContextValue {
  const ctx = useContext(WorkspaceHistoryContext);
  if (!ctx) {
    throw new Error("useWorkspaceHistory must be used inside WorkspaceHistoryProvider");
  }
  return ctx;
}
