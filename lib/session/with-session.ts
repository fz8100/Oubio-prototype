import { NextRequest, NextResponse } from "next/server";
import { getSessionIdFromRequest, clearSessionCookie } from "@/lib/cookies/session";
import { sessionStore } from "@/lib/session";
import { SessionDataSource } from "@/lib/data-source/session-source";
import { runWithDataSource } from "@/lib/data-source";

/**
 * Type representing a Next.js App Router route handler.
 */
type RouteHandler = (
  request: NextRequest,
  ctx?: { params: Promise<Record<string, string>> },
) => Promise<NextResponse> | NextResponse;

/**
 * Wraps a route handler so that every request runs inside an
 * AsyncLocalStorage context with a SessionDataSource scoped
 * to the visitor's session.
 *
 * The wrapper:
 * 1. Reads the `oubio_sid` cookie.
 * 2. If missing or the session is unknown, returns 401 JSON.
 * 3. Touches the session (sliding expiration).
 * 4. Calls `runWithDataSource(sessionDataSource, handler)`.
 *
 * Apply to every route handler under `/app/api/oubio/**` EXCEPT
 * the session lifecycle routes (`start`, `end`, `reset`, `GET session`).
 */
export function withSession(
  handler: RouteHandler,
  options?: { nowProvider?: () => Date },
): RouteHandler {
  const wrapped = async (
    request: NextRequest,
    ctx?: { params: Promise<Record<string, string>> },
  ): Promise<NextResponse> => {
    const sessionId = getSessionIdFromRequest(request);
    if (!sessionId) {
      return noSessionResponse();
    }

    const state = sessionStore.get(sessionId);
    if (!state) {
      const res = noSessionResponse();
      clearSessionCookie(res);
      return res;
    }

    const now = options?.nowProvider?.() ?? new Date();
    sessionStore.touch(sessionId, now);

    const ds = new SessionDataSource(state);
    return runWithDataSource(ds, () => handler(request, ctx));
  };

  return wrapped;
}

function noSessionResponse(): NextResponse {
  return NextResponse.json(
    {
      ok: false,
      error: {
        code: "NO_SESSION",
        message: "No active session. Please start a demo from the home page.",
      },
    },
    { status: 401 },
  );
}

// Exported for tests only — allows injecting a fixed clock for session touch.
export const __test_only__ = { withSession };
