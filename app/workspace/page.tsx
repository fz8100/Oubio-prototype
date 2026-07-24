"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CanvasViewport } from "@/components/workspace/CanvasViewport";
import { CanvasRenderer } from "@/components/canvas/CanvasRenderer";
import { CommandDock } from "@/components/workspace/CommandDock";
import { WorkspaceCanvasHeader } from "@/components/workspace/WorkspaceCanvasHeader";
import { t } from "@/locales";
import { canvasDocumentSchema, type CanvasDocument } from "@/lib/canvas/schema";
import type { CanvasBlock } from "@/lib/canvas/blocks";
import { apiRequest } from "@/lib/api-client";
import { invoiceFormDataSchema } from "@/app/api/oubio/forms/invoice/schema";
import {
  saveCanvasReference,
  clearCanvasReference,
  saveLastCommand,
  loadLastCommand,
} from "@/lib/canvas/persistence";
import { useCanvasRestoration } from "@/hooks/use-canvas-restoration";
import { parseCents } from "@/lib/money";
import { markOubioCachesDirty } from "@/lib/oubio-cache";
import { useWorkspaceActions } from "@/hooks/use-workspace-actions";
import { EMPTY_CANVAS_DOC } from "@/lib/canvas/empty-canvas-doc";
import { composeErrorSurface } from "@/lib/canvas/composers";
import { z } from "zod";

function planningLabel(command: string): string {
  return /invoice/i.test(command)
    ? t("workspace.reviewingInvoicesStatus")
    : t("workspace.planningStatus");
}

const numericFormSchema = z
  .object({
    accountId: z.string().trim().min(1, t("errors.createInvoiceAccountMissing")),
    amount: z.string().trim().min(1, t("errors.createInvoiceAmountInvalid")),
    issuedAt: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a YYYY-MM-DD date"),
    dueAt: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a YYYY-MM-DD date"),
    status: z.enum(["Draft", "Pending", "Overdue", "Paid"]),
    description: z.string().trim().min(1).max(500),
  })
  .strict();

export default function WorkspacePage() {
  const router = useRouter();
  const [currentDoc, setCurrentDoc] = useState<CanvasDocument>(EMPTY_CANVAS_DOC);
  const [planning, setPlanning] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [statusLabel, setStatusLabel] = useState<string>();
  const [lastCommand, setLastCommand] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const inFlightRef = useRef(false);

  useEffect(() => {
    const persisted = loadLastCommand(window.sessionStorage);
    if (persisted) setLastCommand(persisted);
  }, []);

  const replaceDocument = useCallback(async (document: CanvasDocument) => {
    setReplacing(true);
    await new Promise<void>((resolve) => setTimeout(resolve, 100));
    setCurrentDoc(document);
    setLiveAnnouncement(
      t("workspace.canvasUpdatedAnnouncement", { title: document.title }),
    );
    setReplacing(false);
  }, []);

  const notifyHistoryChanged = useCallback(() => {
    window.dispatchEvent(new CustomEvent("oubio:history-changed"));
  }, []);

  const notifyInvoiceUpdated = useCallback((invoiceId: string) => {
    window.dispatchEvent(
      new CustomEvent("oubio:invoice-updated", { detail: { invoiceId } }),
    );
  }, []);

  useEffect(() => {
    const handler = (event: Event) => {
      const custom = event as CustomEvent<CanvasDocument>;
      if (custom.detail) {
        void replaceDocument(custom.detail);
      }
    };
    window.addEventListener("oubio:replace-canvas", handler as EventListener);
    return () =>
      window.removeEventListener("oubio:replace-canvas", handler as EventListener);
  }, [replaceDocument]);

  // Restore persisted canvas reference on mount (cross-page state)
  useCanvasRestoration(replaceDocument);

  const handleSubmit = useCallback(
    async (command: string): Promise<boolean> => {
      const normalized = command.trim().replace(/\s+/g, " ");
      if (!normalized || inFlightRef.current) return false;

      inFlightRef.current = true;
      setPlanning(true);
      setLastCommand(normalized);
      saveLastCommand(window.sessionStorage, normalized);
      setStatusLabel(planningLabel(normalized));

      try {
        const document = await apiRequest("/api/oubio/run", canvasDocumentSchema, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ request: normalized }),
        });
        await replaceDocument(document);
        const successBlock = document.blocks.find(
          (block) => block.type === "change_receipt",
        );
        if (successBlock?.type === "change_receipt" && successBlock.entityId) {
          notifyInvoiceUpdated(successBlock.entityId);
        }
        if (document.status === "SUCCESS" || document.status === "AWAITING_INPUT") {
          notifyHistoryChanged();
          markOubioCachesDirty();
        }
        // Persist pending action reference for delete confirmations
        const confirmBlock = document.blocks.find(
          (block) => block.type === "delete_confirmation",
        );
        if (confirmBlock?.type === "delete_confirmation") {
          saveCanvasReference(window.sessionStorage, {
            kind: "pending",
            pendingActionId: confirmBlock.pendingActionId,
          });
        }
        return true;
      } catch (error) {
        const message =
          error instanceof Error ? error.message : t("workspace.networkError");
        await replaceDocument(composeErrorSurface(message, true));
        return false;
      } finally {
        inFlightRef.current = false;
        setPlanning(false);
        setStatusLabel(undefined);
      }
    },
    [replaceDocument, notifyHistoryChanged, notifyInvoiceUpdated],
  );

  const handleFormSubmit = useCallback(
    async (values: Record<string, string | number>) => {
      if (inFlightRef.current) return;
      const parsed = numericFormSchema.safeParse({
        accountId: String(values.accountId ?? ""),
        amount: String(values.amount ?? ""),
        issuedAt: String(values.issuedAt ?? ""),
        dueAt: String(values.dueAt ?? ""),
        status: String(values.status ?? "Pending"),
        description: String(values.description ?? ""),
      });

      if (!parsed.success) {
        const message = parsed.error.issues[0]?.message ?? t("errors.validationError");
        await replaceDocument(composeErrorSurface(message, false));
        return;
      }

      const cents = parseCents(parsed.data.amount);
      if (cents === null || cents <= 0) {
        await replaceDocument(
          composeErrorSurface(t("errors.createInvoiceAmountInvalid"), false),
        );
        return;
      }

      inFlightRef.current = true;
      setPlanning(true);
      setStatusLabel(t("workspace.executingStatus"));
      try {
        const result = await apiRequest(
          "/api/oubio/forms/invoice",
          invoiceFormDataSchema,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              accountId: parsed.data.accountId,
              amount: parsed.data.amount,
              amountCents: cents,
              status: parsed.data.status,
              issuedAt: parsed.data.issuedAt,
              dueAt: parsed.data.dueAt,
              description: parsed.data.description,
            }),
          },
        );
        saveCanvasReference(window.sessionStorage, {
          kind: "action",
          actionLogId: result.actionLogId,
        });
        await replaceDocument(result.document);
        const successBlock = result.document.blocks.find(
          (block) => block.type === "change_receipt",
        );
        if (successBlock?.type === "change_receipt" && successBlock.entityId) {
          notifyInvoiceUpdated(successBlock.entityId);
        }
        notifyHistoryChanged();
        // A form create mutates data — invalidate CRM caches so navigating to
        // the CRM (cross-page, within the query staleTime) shows the new record.
        markOubioCachesDirty();
      } catch (error) {
        const message =
          error instanceof Error ? error.message : t("workspace.networkError");
        await replaceDocument(composeErrorSurface(message, true));
      } finally {
        inFlightRef.current = false;
        setPlanning(false);
        setStatusLabel(undefined);
      }
    },
    [replaceDocument, notifyHistoryChanged, notifyInvoiceUpdated],
  );

  const handleRetry = useCallback(() => {
    if (lastCommand) void handleSubmit(lastCommand);
  }, [lastCommand, handleSubmit]);

  const restoreEmptyDocument = useCallback(() => {
    clearCanvasReference(window.sessionStorage);
    void replaceDocument(EMPTY_CANVAS_DOC);
  }, [replaceDocument]);

  const clearInvoiceFilters = useCallback(() => {
    void handleSubmit("Show overdue invoices");
  }, [handleSubmit]);

  const handleViewInCrm = useCallback(
    (block: CanvasBlock | undefined) => {
      if (!block) return;
      if (block.type === "change_receipt" && block.entityId) {
        router.push(`/crm/invoices?focus=${encodeURIComponent(block.entityId)}`);
      } else if (block.type === "manual_review") {
        router.push("/crm/invoices");
      } else if (block.type === "undo_receipt" || block.type === "delete_receipt") {
        router.push("/crm/invoices");
      } else {
        router.push("/crm/invoices");
      }
    },
    [router],
  );

  const { handleDeleteConfirm, handleDeleteCancel, handleUndo } = useWorkspaceActions({
    currentDoc,
    inFlightRef,
    replaceDocument,
    notifyHistoryChanged,
    setPlanning,
    setStatusLabel,
  });

  return (
    <>
      <WorkspaceCanvasHeader />
      <CanvasViewport document={currentDoc}>
        <div
          className={`transition-opacity duration-100 ${replacing ? "opacity-60" : "opacity-100"}`}
        >
          <CanvasRenderer
            key={currentDoc.id}
            doc={currentDoc}
            onTaskClick={handleSubmit}
            onRetry={handleRetry}
            onClearFilters={clearInvoiceFilters}
            onFormCancel={restoreEmptyDocument}
            onFormSubmit={handleFormSubmit}
            onDeleteConfirm={handleDeleteConfirm}
            onDeleteCancel={handleDeleteCancel}
            onUndo={handleUndo}
            onViewInCrm={(block) => handleViewInCrm(block)}
            loading={planning}
          />
        </div>
      </CanvasViewport>
      <CommandDock
        onSubmit={handleSubmit}
        disabled={planning}
        statusLabel={statusLabel}
      />
      <div className="sr-only" role="status" aria-live="polite">
        {liveAnnouncement}
      </div>
    </>
  );
}
