import { useEffect } from "react";
import { canvasDocumentSchema, type CanvasDocument } from "@/lib/canvas/schema";
import { apiRequest } from "@/lib/api-client";
import { loadCanvasReference, clearStaleCanvasReference } from "@/lib/canvas/persistence";
import { composeStaleSessionSurface } from "@/lib/canvas/composers";

/**
 * On mount, check sessionStorage for a persisted canvas reference and
 * rebuild the action receipt or pending confirmation surface.
 * Clears stale references automatically on NOT_FOUND.
 */
export function useCanvasRestoration(
  replaceDocument: (document: CanvasDocument) => Promise<void>,
): void {
  useEffect(() => {
    const persisted = loadCanvasReference(window.sessionStorage);
    if (!persisted) return;

    const controller = new AbortController();

    if (persisted.kind === "action") {
      const actionLogId = persisted.actionLogId;
      apiRequest(
        `/api/oubio/actions/${encodeURIComponent(actionLogId)}/surface`,
        canvasDocumentSchema,
        { signal: controller.signal },
      )
        .then((doc) => replaceDocument(doc))
        .catch((error) => {
          if (clearStaleCanvasReference(window.sessionStorage, error)) {
            void replaceDocument(composeStaleSessionSurface());
          }
        });
    } else {
      // Use dedicated GET /pending/[id] route to check pending action status
      const pendingActionId = persisted.pendingActionId;
      apiRequest(
        `/api/oubio/pending/${encodeURIComponent(pendingActionId)}`,
        canvasDocumentSchema,
        { signal: controller.signal },
      )
        .then((doc) => replaceDocument(doc))
        .catch((error) => {
          if (clearStaleCanvasReference(window.sessionStorage, error)) {
            void replaceDocument(composeStaleSessionSurface());
          }
        });
    }

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
