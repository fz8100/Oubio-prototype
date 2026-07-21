import { NextRequest, NextResponse } from "next/server";
import { ok } from "@/lib/errors";
import { parseRouteId } from "@/lib/http/request-validation";
import {
  undoInvoiceUpdate,
  UndoNotEligibleError,
  UndoConcurrentChangeError,
  UndoInvoiceMissingError,
  UndoAccountMissingError,
  UndoSnapshotMalformedError,
} from "@/lib/services/invoice-undo";
import { undoInvoiceCreate } from "@/lib/services/invoice-undo-create";
import {
  blockUndoInvoiceUpdate,
  blockUndoInvoiceCreate,
} from "@/lib/services/invoice-undo-blocked";
import { composeUndoReceipt, composeManualReview } from "@/lib/canvas/composers-undo";
import {
  composeUndoCompletedSurface,
  composeRecordDeletedSurface,
  composeMissingAccountRelationSurface,
  composeMalformedSnapshotSurface,
  composeRecordNotFoundSurface,
  composeDatabaseFailureSurface,
} from "@/lib/canvas/composers-errors";
import type { CanvasDocument } from "@/lib/canvas/schema";
import { canvasDocumentSchema } from "@/lib/canvas/schema";
import { undoResultSchema } from "./schema";
import { getDataSource } from "@/lib/data-source";
import { withSession } from "@/lib/session/with-session";
import { getActionLogById } from "@/lib/queries/history";
import { restoreDeletedInvoice } from "@/lib/services/delete-restore";

function respondDoc(doc: CanvasDocument) {
  const validated = canvasDocumentSchema.parse(doc);
  return NextResponse.json(ok(validated));
}

function respondPayload(obj: unknown) {
  return NextResponse.json(ok(obj));
}

export const POST = withSession(
  async (
    _request: NextRequest,
    { params }: { params: Promise<{ actionLogId: string }> },
  ) => {
    try {
      const actionLogId = parseRouteId((await params).actionLogId);

      const ds = getDataSource();
      const entry = await getActionLogById(ds, actionLogId);
      if (!entry) {
        return respondDoc(composeRecordNotFoundSurface("Action log"));
      }

      let result;
      if (entry.isCreate && entry.actionType === "CREATE_INVOICE") {
        result = await undoInvoiceCreate(ds, { actionLogId });
      } else if (entry.isUpdate && entry.actionType === "UPDATE_INVOICE") {
        result = await undoInvoiceUpdate(ds, { actionLogId });
      } else if (entry.isDelete && entry.actionType === "DELETE_INVOICE") {
        result = await restoreDeletedInvoice(ds, { actionLogId });
      } else {
        return respondDoc(composeRecordNotFoundSurface("Undo action type"));
      }

      const validated = undoResultSchema.parse(result);
      const document = composeUndoReceipt(validated);

      return respondPayload({ document, undoResult: validated });
    } catch (error) {
      if (error instanceof UndoConcurrentChangeError) {
        try {
          const actionLogId = parseRouteId((await params).actionLogId);
          const ds = getDataSource();
          const entry = await getActionLogById(ds, actionLogId);
          if (!entry) {
            return respondDoc(composeRecordNotFoundSurface("Action log"));
          }

          let blocked;
          if (entry.isCreate && entry.actionType === "CREATE_INVOICE") {
            blocked = await blockUndoInvoiceCreate(ds, { actionLogId });
          } else if (entry.isUpdate && entry.actionType === "UPDATE_INVOICE") {
            blocked = await blockUndoInvoiceUpdate(ds, { actionLogId });
          } else {
            return respondDoc(composeDatabaseFailureSurface());
          }

          const document = composeManualReview(blocked);
          return respondPayload({ document, blockedUndo: blocked });
        } catch {
          return respondDoc(composeDatabaseFailureSurface());
        }
      }

      if (error instanceof UndoNotEligibleError) {
        return respondDoc(composeUndoCompletedSurface(error.message));
      }
      if (error instanceof UndoInvoiceMissingError) {
        return respondDoc(composeRecordDeletedSurface(error.message));
      }
      if (error instanceof UndoAccountMissingError) {
        return respondDoc(composeMissingAccountRelationSurface(error.message));
      }
      if (error instanceof UndoSnapshotMalformedError) {
        return respondDoc(composeMalformedSnapshotSurface());
      }
      return respondDoc(composeDatabaseFailureSurface());
    }
  },
);
