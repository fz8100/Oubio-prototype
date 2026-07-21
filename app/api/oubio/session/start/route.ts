import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sessionStore } from "@/lib/session";
import { setSessionCookie } from "@/lib/cookies/session";
import { toHttpError, validationError, ok } from "@/lib/errors";

const startBodySchema = z.object({}).strict();

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = startBodySchema.safeParse(body);
    if (!parsed.success) {
      throw validationError("Invalid request body");
    }

    const state = await sessionStore.create();
    const expiresAt = new Date(state.expiresAt);
    const res = NextResponse.json(
      ok({ sessionId: state.id, expiresAt: state.expiresAt }),
    );
    setSessionCookie(res, state.id, expiresAt);
    return res;
  } catch (error) {
    const { status, body } = toHttpError(error);
    return NextResponse.json(body, { status });
  }
}
