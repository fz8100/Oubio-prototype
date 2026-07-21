import { NextRequest, NextResponse } from "next/server";
import { ok } from "@/lib/errors";
import { parseRouteId } from "@/lib/http/request-validation";
import { withSession } from "@/lib/session/with-session";
import { confirmRequestSchema } from "./schema";
import {
  executeDeleteInvoice,
  DeletePendingExpiredError,
  DeletePendingAlreadyUsedError,
  DeletePendingVersionChangedError,
  DeleteTargetNotFoundError,
  DeletePendingHashMismatchError,
} from "@/lib/services/delete-invoice";
import {
  composeDeleteReceipt,
  composeRecordChanged,
  composePendingExpiredSurface,
  composePendingAlreadyUsedSurface,
  composeRecordNotFoundSurface,
  composeConflictSurface,
  composeInvalidAmountDateSurface,
  composeDatabaseFailureSurface,
} from "@/lib/canvas/composers";
import { canvasDocumentSchema } from "@/lib/canvas/schema";
import { getDataSource } from "@/lib/data-source";

function safeDoc(doc: unknown): unknown {
  const validated = canvasDocumentSchema.safeParse(doc);
  return validated.success ? validated.data : doc;
}

export const POST = withSession(
  async (
    request: NextRequest,
    { params }: { params: Promise<{ pendingActionId: string }> },
  ) => {
    try {
      const pendingActionId = parseRouteId((await params).pendingActionId);

      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return NextResponse.json(
          ok(composeInvalidAmountDateSurface("Invalid request body.")),
        );
      }

      const parsed = confirmRequestSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          ok(
            composeInvalidAmountDateSurface("Confirmation requires acknowledged: true."),
          ),
        );
      }

      if (parsed.data.pendingActionId !== pendingActionId) {
        return NextResponse.json(
          ok(composeInvalidAmountDateSurface("Pending action ID mismatch.")),
        );
      }

      const ds = getDataSource();
      const receipt = await executeDeleteInvoice(ds, { pendingActionId });
      const document = composeDeleteReceipt(receipt);
      const validated = canvasDocumentSchema.parse(document);

      return NextResponse.json(ok(validated));
    } catch (error) {
      if (error instanceof DeletePendingVersionChangedError) {
        const id = parseRouteId((await params).pendingActionId);
        let entityLabel = "invoice";
        try {
          const ds = getDataSource();
          const pending = await ds.pendingActions.getById(id);
          if (pending) entityLabel = pending.entityLabel;
        } catch {
          // Use default
        }
        return NextResponse.json(ok(safeDoc(composeRecordChanged(id, entityLabel))));
      }
      if (error instanceof DeletePendingExpiredError) {
        const id = parseRouteId((await params).pendingActionId);
        let entityLabel = "invoice";
        try {
          const ds = getDataSource();
          const pending = await ds.pendingActions.getById(id);
          if (pending) entityLabel = pending.entityLabel;
        } catch {
          // Use default
        }
        return NextResponse.json(ok(composePendingExpiredSurface(entityLabel)));
      }
      if (error instanceof DeletePendingAlreadyUsedError) {
        const id = parseRouteId((await params).pendingActionId);
        let entityLabel = "invoice";
        try {
          const ds = getDataSource();
          const pending = await ds.pendingActions.getById(id);
          if (pending) entityLabel = pending.entityLabel;
        } catch {
          // Use default
        }
        return NextResponse.json(ok(composePendingAlreadyUsedSurface(entityLabel)));
      }
      if (error instanceof DeletePendingHashMismatchError) {
        return NextResponse.json(
          ok(composeConflictSurface("The action payload has been tampered with.")),
        );
      }
      if (error instanceof DeleteTargetNotFoundError) {
        return NextResponse.json(ok(composeRecordNotFoundSurface("Target invoice")));
      }
      return NextResponse.json(ok(composeDatabaseFailureSurface()));
    }
  },
);
