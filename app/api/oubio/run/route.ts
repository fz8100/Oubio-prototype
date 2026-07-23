import { NextRequest, NextResponse } from "next/server";
import { withSession } from "@/lib/session/with-session";
import { canvasDocumentSchema } from "@/lib/canvas/schema";
import { runAgent } from "@/lib/agent/engine";
import {
  composeCapabilitiesSurface,
  composeInvalidAmountDateSurface,
  composeErrorSurface,
} from "@/lib/canvas/composers";
import { ok } from "@/lib/errors";
import { getDataSource } from "@/lib/data-source";
import { detectBulkWriteIntent } from "@/lib/services/bulk-write-intent";
import { detectHelpIntent } from "@/lib/services/help-intent";
import { handleUndoRun } from "@/lib/services/undo-run-handler";
import { z } from "zod";

const requestSchema = z
  .object({ request: z.string() })
  .strict()
  .transform(({ request }) => ({
    request: request.trim().replace(/\s+/g, " "),
  }))
  .pipe(z.object({ request: z.string().min(1).max(2000) }).strict());

function safeCanvasDoc(doc: unknown): unknown {
  const validated = canvasDocumentSchema.safeParse(doc);
  if (!validated.success) {
    return composeErrorSurface("Internal composition error. Please try again.", true);
  }
  return validated.data;
}

export const POST = withSession(async (request: NextRequest) => {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      body = null;
    }
    const parsed = requestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        ok(composeInvalidAmountDateSurface("Please enter a valid request.")),
      );
    }

    const normalized = parsed.data.request;

    if (detectHelpIntent(normalized)) {
      return NextResponse.json(ok(composeCapabilitiesSurface()));
    }

    if (detectBulkWriteIntent(normalized)) {
      return NextResponse.json(
        ok(
          composeErrorSurface(
            "Bulk writes across multiple records aren't supported yet. Please update or delete one invoice at a time.",
            false,
          ),
        ),
      );
    }

    const ds = getDataSource();

    // Undo is handled directly — the agent does not (yet) have an undo tool.
    const undoMatch = normalized.match(/\bundo\b/i);
    if (undoMatch) {
      const doc = await handleUndoRun(ds, {});
      return NextResponse.json(ok(safeCanvasDoc(doc)));
    }

    const doc = await runAgent(normalized, ds);
    return NextResponse.json(ok(safeCanvasDoc(doc)));
  } catch {
    return NextResponse.json(
      ok(composeErrorSurface("An unexpected error occurred. Please try again.", false)),
    );
  }
});
