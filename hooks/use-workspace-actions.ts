import { useCallback } from "react";
import { canvasDocumentSchema, type CanvasDocument } from "@/lib/canvas/schema";
import type { CanvasBlock } from "@/lib/canvas/blocks";
import { composeErrorSurface } from "@/lib/canvas/composers";
import { apiRequest } from "@/lib/api-client";
import { saveCanvasReference, clearCanvasReference } from "@/lib/canvas/persistence";
import { undoResponseDataSchema } from "@/app/api/oubio/undo/[actionLogId]/schema";
import { markOubioCachesDirty } from "@/lib/oubio-cache";
import { t } from "@/locales";

interface UseWorkspaceActionsOptions {
  currentDoc: CanvasDocument;
  inFlightRef: React.MutableRefObject<boolean>;
  replaceDocument: (document: CanvasDocument) => Promise<void>;
  notifyHistoryChanged: () => void;
  setPlanning: (value: boolean) => void;
  setStatusLabel: (label: string | undefined) => void;
}

export function useWorkspaceActions(options: UseWorkspaceActionsOptions) {
  const {
    currentDoc,
    inFlightRef,
    replaceDocument,
    notifyHistoryChanged,
    setPlanning,
    setStatusLabel,
  } = options;

  const handleDeleteConfirm = useCallback(async () => {
    if (inFlightRef.current) return;
    const confirmBlock = currentDoc.blocks.find(
      (block): block is Extract<CanvasBlock, { type: "delete_confirmation" }> =>
        block.type === "delete_confirmation",
    );
    if (!confirmBlock) return;

    inFlightRef.current = true;
    setPlanning(true);
    setStatusLabel(t("workspace.executingStatus"));
    try {
      const document = await apiRequest(
        `/api/oubio/confirm/${encodeURIComponent(confirmBlock.pendingActionId)}`,
        canvasDocumentSchema,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pendingActionId: confirmBlock.pendingActionId,
            acknowledged: true,
          }),
        },
      );
      clearCanvasReference(window.sessionStorage);
      await replaceDocument(document);
      notifyHistoryChanged();
      // A delete mutates data — invalidate CRM caches so navigating to the CRM
      // (cross-page, within the query staleTime) reflects the removal.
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
  }, [
    currentDoc,
    inFlightRef,
    replaceDocument,
    notifyHistoryChanged,
    setPlanning,
    setStatusLabel,
  ]);

  const handleDeleteCancel = useCallback(async () => {
    if (inFlightRef.current) return;
    const confirmBlock = currentDoc.blocks.find(
      (block): block is Extract<CanvasBlock, { type: "delete_confirmation" }> =>
        block.type === "delete_confirmation",
    );
    if (!confirmBlock) return;

    inFlightRef.current = true;
    setPlanning(true);
    try {
      const document = await apiRequest(
        `/api/oubio/cancel/${encodeURIComponent(confirmBlock.pendingActionId)}`,
        canvasDocumentSchema,
        { method: "POST" },
      );
      clearCanvasReference(window.sessionStorage);
      await replaceDocument(document);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : t("workspace.networkError");
      await replaceDocument(composeErrorSurface(message, true));
    } finally {
      inFlightRef.current = false;
      setPlanning(false);
      setStatusLabel(undefined);
    }
  }, [currentDoc, inFlightRef, replaceDocument, setPlanning, setStatusLabel]);

  const handleUndo = useCallback(async () => {
    if (inFlightRef.current) return;
    const receiptBlock = currentDoc.blocks.find(
      (
        block,
      ): block is Extract<
        CanvasBlock,
        { type: "change_receipt" | "undo_receipt" | "delete_receipt" }
      > =>
        block.type === "change_receipt" ||
        block.type === "undo_receipt" ||
        block.type === "delete_receipt",
    );
    if (!receiptBlock) return;

    const actionLogId =
      "actionLogId" in receiptBlock
        ? (receiptBlock as { actionLogId: string }).actionLogId
        : null;
    if (!actionLogId) return;

    inFlightRef.current = true;
    setPlanning(true);
    setStatusLabel(t("workspace.executingStatus"));
    try {
      const result = await apiRequest(
        `/api/oubio/undo/${encodeURIComponent(actionLogId)}`,
        undoResponseDataSchema,
        { method: "POST" },
      );
      const restoredActionLogId = result.undoResult?.actionLogId ?? actionLogId;
      saveCanvasReference(window.sessionStorage, {
        kind: "action",
        actionLogId: restoredActionLogId,
      });
      await replaceDocument(result.document);
      notifyHistoryChanged();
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
  }, [
    currentDoc,
    inFlightRef,
    replaceDocument,
    notifyHistoryChanged,
    setPlanning,
    setStatusLabel,
  ]);

  return { handleDeleteConfirm, handleDeleteCancel, handleUndo };
}
