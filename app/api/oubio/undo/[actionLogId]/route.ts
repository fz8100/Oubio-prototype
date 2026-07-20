import { NextRequest, NextResponse } from "next/server";
import { AppError, ok, toHttpError } from "@/lib/errors";
import { parseRouteId } from "@/lib/http/request-validation";
import {
  undoInvoiceUpdate,
  undoInvoiceCreate,
  UndoNotEligibleError,
  UndoConcurrentChangeError,
  UndoInvoiceMissingError,
  UndoAccountMissingError,
  UndoSnapshotMalformedError,
} from "@/lib/services/invoice-undo";
import {
  blockUndoInvoiceUpdate,
  blockUndoInvoiceCreate,
} from "@/lib/services/invoice-undo-blocked";
import { composeUndoReceipt, composeManualReview } from "@/lib/canvas/composers-undo";
import { undoResultSchema } from "./schema";
import { getActionLogById } from "@/lib/queries/history";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ actionLogId: string }> },
) {
  try {
    const actionLogId = parseRouteId((await params).actionLogId);

    // Load action log to determine action type
    const entry = await getActionLogById(actionLogId);
    if (!entry) {
      const err = toHttpError(new AppError("NOT_FOUND", "Action log not found"));
      return NextResponse.json(err.body, { status: err.status });
    }

    let result;

    if (entry.isCreate && entry.actionType === "CREATE_INVOICE") {
      result = await undoInvoiceCreate({ actionLogId });
    } else if (entry.isUpdate && entry.actionType === "UPDATE_INVOICE") {
      result = await undoInvoiceUpdate({ actionLogId });
    } else {
      const err = toHttpError(
        new AppError("UNSUPPORTED", "Undo is not supported for this action type"),
      );
      return NextResponse.json(err.body, { status: err.status });
    }

    const validated = undoResultSchema.parse(result);
    const document = composeUndoReceipt(validated);

    return NextResponse.json(ok({ document, undoResult: validated }));
  } catch (error) {
    if (error instanceof UndoConcurrentChangeError) {
      // Version mismatch: mark as blocked, compose ManualReview
      try {
        const actionLogId = parseRouteId((await params).actionLogId);
        const entry = await getActionLogById(actionLogId);
        if (!entry) {
          const err = toHttpError(new AppError("NOT_FOUND", "Action log not found"));
          return NextResponse.json(err.body, { status: err.status });
        }

        let blocked;
        if (entry.isCreate && entry.actionType === "CREATE_INVOICE") {
          blocked = await blockUndoInvoiceCreate({ actionLogId });
        } else if (entry.isUpdate && entry.actionType === "UPDATE_INVOICE") {
          blocked = await blockUndoInvoiceUpdate({ actionLogId });
        } else {
          // Should not reach here given the original error was UndoConcurrentChangeError
          const err = toHttpError(
            new AppError("INTERNAL_ERROR", "Unexpected blocked undo type"),
          );
          return NextResponse.json(err.body, { status: err.status });
        }

        const document = composeManualReview(blocked);
        return NextResponse.json(ok({ document, blockedUndo: blocked }));
      } catch (blockError) {
        const err = toHttpError(blockError);
        return NextResponse.json(err.body, { status: err.status });
      }
    }

    if (error instanceof UndoNotEligibleError) {
      const err = toHttpError(
        new AppError("VALIDATION_ERROR", error.message, error.message),
      );
      return NextResponse.json(err.body, { status: err.status });
    }
    if (error instanceof UndoInvoiceMissingError) {
      const err = toHttpError(new AppError("NOT_FOUND", error.message));
      return NextResponse.json(err.body, { status: err.status });
    }
    if (error instanceof UndoAccountMissingError) {
      const err = toHttpError(
        new AppError("VALIDATION_ERROR", error.message, error.message),
      );
      return NextResponse.json(err.body, { status: err.status });
    }
    if (error instanceof UndoSnapshotMalformedError) {
      const err = toHttpError(
        new AppError("INTERNAL_ERROR", error.message, error.message),
      );
      return NextResponse.json(err.body, { status: err.status });
    }
    const err = toHttpError(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
