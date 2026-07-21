import { NextRequest, NextResponse } from "next/server";
import { ok } from "@/lib/errors";
import { parseRouteId } from "@/lib/http/request-validation";
import { getDataSource } from "@/lib/data-source";
import { withSession } from "@/lib/session/with-session";
import { getAppNow } from "@/lib/dates";
import { canvasDocumentSchema } from "@/lib/canvas/schema";
import {
  composeDeleteConfirmation,
  composePendingExpiredSurface,
  composePendingAlreadyUsedSurface,
  composeRecordNotFoundSurface,
  composeErrorSurface,
} from "@/lib/canvas/composers";
import type { DeletePayload } from "@/lib/services/delete-invoice";

export const GET = withSession(
  async (
    _request: NextRequest,
    { params }: { params: Promise<{ pendingActionId: string }> },
  ) => {
    try {
      const ds = getDataSource();
      const pendingActionId = parseRouteId((await params).pendingActionId);

      const pending = await ds.pendingActions.getById(pendingActionId);

      if (!pending) {
        return NextResponse.json(
          ok(composeRecordNotFoundSurface("Pending confirmation")),
        );
      }

      if (pending.status === "CANCELLED") {
        return NextResponse.json(
          ok(composePendingAlreadyUsedSurface(pending.entityLabel)),
        );
      }

      if (pending.status === "EXECUTED") {
        return NextResponse.json(
          ok(composePendingAlreadyUsedSurface(pending.entityLabel)),
        );
      }

      if (new Date(pending.expiresAt) < getAppNow()) {
        return NextResponse.json(ok(composePendingExpiredSurface(pending.entityLabel)));
      }

      const payload = JSON.parse(pending.resolvedPayload) as DeletePayload;

      const document = composeDeleteConfirmation({
        pendingActionId: pending.id,
        expiresAt: new Date(pending.expiresAt).toISOString(),
        payload,
      });

      const validated = canvasDocumentSchema.parse(document);
      return NextResponse.json(ok(validated));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Internal error";
      return NextResponse.json(ok(composeErrorSurface(message, true)));
    }
  },
);
