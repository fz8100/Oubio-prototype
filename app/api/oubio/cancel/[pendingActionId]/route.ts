import { NextRequest, NextResponse } from "next/server";
import { ok } from "@/lib/errors";
import { parseRouteId } from "@/lib/http/request-validation";
import {
  cancelPendingAction,
  DeletePendingExpiredError,
  DeletePendingAlreadyUsedError,
} from "@/lib/services/delete-invoice";
import {
  composeUnsupportedSurface,
  composePendingExpiredSurface,
  composePendingAlreadyUsedSurface,
  composeDatabaseFailureSurface,
} from "@/lib/canvas/composers";
import { canvasDocumentSchema } from "@/lib/canvas/schema";
import { pendingActions } from "@/lib/dynamo";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ pendingActionId: string }> },
) {
  const pendingActionId = parseRouteId((await params).pendingActionId);
  try {
    await cancelPendingAction(pendingActionId);

    const document = composeUnsupportedSurface(
      "Deletion cancelled. The invoice was not removed.",
    );
    const validated = canvasDocumentSchema.parse(document);

    return NextResponse.json(ok(validated));
  } catch (error) {
    if (error instanceof DeletePendingExpiredError) {
      let entityLabel = "invoice";
      try {
        const pending = await pendingActions.getById(pendingActionId);
        if (pending) entityLabel = pending.entityLabel;
      } catch {
        // Use default
      }
      return NextResponse.json(ok(composePendingExpiredSurface(entityLabel)));
    }
    if (error instanceof DeletePendingAlreadyUsedError) {
      let entityLabel = "invoice";
      try {
        const pending = await pendingActions.getById(pendingActionId);
        if (pending) entityLabel = pending.entityLabel;
      } catch {
        // Use default
      }
      return NextResponse.json(ok(composePendingAlreadyUsedSurface(entityLabel)));
    }
    return NextResponse.json(ok(composeDatabaseFailureSurface()));
  }
}
