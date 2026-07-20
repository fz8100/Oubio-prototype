import { NextRequest, NextResponse } from "next/server";
import { ok, toHttpError, validationError } from "@/lib/errors";
import { getEnv } from "@/lib/env";
import { seedDatabase } from "@/lib/services/seed-service";
import { prisma } from "@/lib/db";

/**
 * POST /api/oubio/reset
 *
 * Protected reset endpoint for the founder sandbox.
 * Only accessible when FOUNDER_SANDBOX=true.
 * Requires DEMO_RESET_TOKEN via Authorization header.
 * Rejects concurrent reset attempts.
 *
 * The token is never exposed in client-side JavaScript.
 */
let resetInProgress = false;

export async function POST(request: NextRequest) {
  const env = getEnv();

  if (!env.FOUNDER_SANDBOX) {
    const err = toHttpError(
      validationError("Reset is only available in the founder sandbox."),
    );
    return NextResponse.json(err.body, { status: err.status });
  }

  const authHeader = request.headers.get("authorization");
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token || token !== env.DEMO_RESET_TOKEN) {
    const err = toHttpError(
      validationError("Unauthorized. Provide a valid reset token."),
    );
    return NextResponse.json(err.body, { status: 403 });
  }

  if (resetInProgress) {
    const err = toHttpError(
      validationError("A reset is already in progress. Please wait."),
    );
    return NextResponse.json(err.body, { status: 409 });
  }

  try {
    resetInProgress = true;
    await seedDatabase(prisma);

    return NextResponse.json(
      ok({
        message: "Demo data has been reset successfully.",
        timestamp: new Date().toISOString(),
      }),
    );
  } catch (error) {
    const err = toHttpError(error);
    return NextResponse.json(err.body, { status: err.status });
  } finally {
    resetInProgress = false;
  }
}
