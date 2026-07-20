import { NextRequest, NextResponse } from "next/server";
import { ok } from "@/lib/errors";
import { parseRouteId } from "@/lib/http/request-validation";
import { prisma } from "@/lib/db";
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

/**
 * GET /api/oubio/pending/[pendingActionId]
 *
 * Returns the delete confirmation Canvas document if the pending action
 * is still valid (PENDING and unexpired). Returns a typed error surface
 * if expired, already used, cancelled, or not found.
 *
 * Used by the workspace page to restore a persisted pending-confirmation
 * reference after navigating away and returning.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ pendingActionId: string }> },
) {
  try {
    const pendingActionId = parseRouteId((await params).pendingActionId);

    const pending = await prisma.pendingAction.findUnique({
      where: { id: pendingActionId },
    });

    if (!pending) {
      return NextResponse.json(ok(composeRecordNotFoundSurface("Pending confirmation")));
    }

    if (pending.status === "CANCELLED") {
      return NextResponse.json(ok(composePendingAlreadyUsedSurface(pending.entityLabel)));
    }

    if (pending.status === "EXECUTED") {
      return NextResponse.json(ok(composePendingAlreadyUsedSurface(pending.entityLabel)));
    }

    if (new Date(pending.expiresAt) < getAppNow()) {
      return NextResponse.json(ok(composePendingExpiredSurface(pending.entityLabel)));
    }

    // Valid pending action — rebuild confirmation surface
    const payload = JSON.parse(pending.resolvedPayload) as DeletePayload;

    const document = composeDeleteConfirmation({
      pendingActionId: pending.id,
      expiresAt: pending.expiresAt.toISOString(),
      payload,
    });

    const validated = canvasDocumentSchema.parse(document);
    return NextResponse.json(ok(validated));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal error";
    return NextResponse.json(ok(composeErrorSurface(message, true)));
  }
}
