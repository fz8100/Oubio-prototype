"use client";

import React, { useState, useCallback } from "react";
import { CanvasViewport } from "@/components/workspace/CanvasViewport";
import { CanvasRenderer } from "@/components/canvas/CanvasRenderer";
import { CommandDock } from "@/components/workspace/CommandDock";
import { t } from "@/locales";
import type { CanvasDocument } from "@/lib/canvas/schema";

const EMPTY_DOC: CanvasDocument = {
  id: "empty",
  requestLabel: "",
  title: t("workspace.pageTitle"),
  subtitle: t("workspace.pageSubtitle"),
  status: "READY",
  blocks: [
    {
      type: "empty_state",
      id: "empty-start",
      title: t("workspace.emptyTitle"),
      description: t("workspace.emptyDescription"),
      tasks: [
        {
          label: t("workspace.taskReviewPending"),
          description: t("workspace.taskReviewPendingDesc"),
          icon: "table",
          command: "How many invoices are pending?",
        },
        {
          label: t("workspace.taskCompare"),
          description: t("workspace.taskCompareDesc"),
          icon: "chart",
          command: "Compare paid and overdue invoices this month.",
        },
        {
          label: t("workspace.taskCreate"),
          description: t("workspace.taskCreateDesc"),
          icon: "form",
          command:
            "Create an invoice for Northstar Labs for $8,500 due August 15 for onboarding support.",
        },
        {
          label: t("workspace.taskUpdate"),
          description: t("workspace.taskUpdateDesc"),
          icon: "action",
          command: "Mark invoice INV-2026-1047 as paid.",
        },
      ],
    },
  ],
  generatedAt: new Date().toISOString(),
};

export default function WorkspacePage() {
  const [currentDoc, setCurrentDoc] = useState<CanvasDocument>(EMPTY_DOC);
  const [planning, setPlanning] = useState(false);
  const [statusLabel, setStatusLabel] = useState<string | undefined>();

  const handleSubmit = useCallback(async (command: string) => {
    setPlanning(true);
    setStatusLabel("Processing request…");

    try {
      const res = await fetch("/api/oubio/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request: command }),
      });
      const json = await res.json();

      if (json.ok && json.data) {
        setCurrentDoc(json.data as CanvasDocument);
      } else {
        setCurrentDoc(EMPTY_DOC);
      }
    } catch {
      setCurrentDoc(EMPTY_DOC);
    } finally {
      setPlanning(false);
      setStatusLabel(undefined);
    }
  }, []);

  const handleTaskClick = useCallback(
    (command: string) => {
      handleSubmit(command);
    },
    [handleSubmit],
  );

  return (
    <>
      <CanvasViewport document={currentDoc}>
        <CanvasRenderer doc={currentDoc} onTaskClick={handleTaskClick} />
      </CanvasViewport>
      <CommandDock
        onSubmit={handleSubmit}
        disabled={planning}
        statusLabel={statusLabel}
      />
    </>
  );
}
