import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionIdFromRequest, clearSessionCookie } from "@/lib/cookies/session";
import { sessionStore } from "@/lib/session";
import { toHttpError, validationError, ok } from "@/lib/errors";

const endBodySchema = z.object({}).strict();

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = endBodySchema.safeParse(body);
    if (!parsed.success) {
      throw validationError("Invalid request body");
    }

    const sessionId = getSessionIdFromRequest(request);
    if (sessionId) {
      await sessionStore.evict(sessionId);
    }

    const res = NextResponse.json(ok(null));
    clearSessionCookie(res);
    return res;
  } catch (error) {
    const { status, body } = toHttpError(error);
    return NextResponse.json(body, { status });
  }
}
