import { NextRequest, NextResponse } from "next/server";
import { AppError, ok, toHttpError } from "@/lib/errors";
import { getAppNow } from "@/lib/dates";
import { getEnv } from "@/lib/env";
import { seedDatabase } from "@/lib/services/seed-service";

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
      new AppError("VALIDATION_ERROR", "Reset is only available in the founder sandbox."),
    );
    return NextResponse.json(err.body, { status: err.status });
  }

  const authHeader = request.headers.get("authorization");
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token || token !== env.DEMO_RESET_TOKEN) {
    const err = toHttpError(
      new AppError("VALIDATION_ERROR", "Unauthorized. Provide a valid reset token."),
    );
    return NextResponse.json(err.body, { status: 403 });
  }

  if (resetInProgress) {
    const err = toHttpError(
      new AppError("CONFLICT", "A reset is already in progress. Please wait."),
    );
    return NextResponse.json(err.body, { status: err.status });
  }

  try {
    resetInProgress = true;
    await seedDatabase();

    return NextResponse.json(
      ok({
        message: "Demo data has been reset successfully.",
        timestamp: getAppNow().toISOString(),
      }),
    );
  } catch (error) {
    const err = toHttpError(error);
    return NextResponse.json(err.body, { status: err.status });
  } finally {
    resetInProgress = false;
  }
}
