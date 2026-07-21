import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionIdFromRequest, refreshSessionCookie } from "@/lib/cookies/session";
import { sessionStore } from "@/lib/session";
import { toHttpError, validationError, ok, notFound } from "@/lib/errors";

const resetBodySchema = z.object({}).strict();

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = resetBodySchema.safeParse(body);
    if (!parsed.success) {
      throw validationError("Invalid request body");
    }

    const sessionId = getSessionIdFromRequest(request);
    if (!sessionId) {
      throw notFound("Session");
    }

    const state = await sessionStore.resetSession(sessionId);
    if (!state) {
      throw notFound("Session");
    }

    const expiresAt = new Date(state.expiresAt);
    const res = NextResponse.json(
      ok({ sessionId: state.id, expiresAt: state.expiresAt }),
    );
    refreshSessionCookie(res, state.id, expiresAt);
    return res;
  } catch (error) {
    const { status, body } = toHttpError(error);
    return NextResponse.json(body, { status });
  }
}
