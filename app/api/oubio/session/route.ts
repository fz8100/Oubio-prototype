import { NextRequest, NextResponse } from "next/server";
import { getSessionIdFromRequest } from "@/lib/cookies/session";
import { sessionStore } from "@/lib/session";
import { ok } from "@/lib/errors";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const sessionId = getSessionIdFromRequest(request);
  if (!sessionId) {
    return NextResponse.json(ok({ active: false }));
  }

  const state = await sessionStore.get(sessionId);
  if (!state) {
    return NextResponse.json(ok({ active: false }));
  }

  return NextResponse.json(ok({ active: true, expiresAt: state.expiresAt }));
}
