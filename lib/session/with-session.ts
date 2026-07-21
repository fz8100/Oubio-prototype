import { NextRequest, NextResponse } from "next/server";
import { getSessionIdFromRequest, clearSessionCookie } from "@/lib/cookies/session";
import { getAppNow } from "@/lib/dates";
import { AppError, toHttpError } from "@/lib/errors";
import { sessionStore } from "@/lib/session";
import { SessionDataSource } from "@/lib/data-source/session-source";
import { runWithDataSource } from "@/lib/data-source";

/**
 * Wraps a route handler so that every request runs inside an
 * AsyncLocalStorage context with a SessionDataSource scoped
 * to the visitor's session.
 *
 * The wrapper:
 * 1. Reads the `oubio_sid` cookie.
 * 2. If missing or the session is unknown, returns a 401 with the
 *    localized `NO_SESSION` error.
 * 3. Touches the session (sliding expiration).
 * 4. Calls `runWithDataSource(sessionDataSource, handler)`.
 *
 * Apply to every route handler under `/app/api/**` EXCEPT
 * the session lifecycle routes (`start`, `end`, `reset`, `GET session`).
 *
 * The context type is inferred from the inner handler so each
 * route file can keep its own typed `ctx.params`
 * (e.g. `Promise<{ id: string }>`) without widening it to a
 * structural supertype.
 */
export function withSession<C, R extends Promise<NextResponse> | NextResponse>(
  handler: (request: NextRequest, ctx: C) => R,
): (request: NextRequest, ctx: C) => Promise<NextResponse> {
  return async (request: NextRequest, ctx: C): Promise<NextResponse> => {
    const sessionId = getSessionIdFromRequest(request);
    if (!sessionId) {
      return noSessionResponse();
    }

    const state = await sessionStore.get(sessionId);
    if (!state) {
      const res = noSessionResponse();
      clearSessionCookie(res);
      return res;
    }

    const now = getAppNow();
    await sessionStore.touch(sessionId, now);

    const ds = new SessionDataSource(state);
    return runWithDataSource(ds, () => handler(request, ctx)) as Promise<NextResponse>;
  };
}

function noSessionResponse(): NextResponse {
  const { status, body } = toHttpError(
    new AppError("NO_SESSION", "Missing or invalid session"),
  );
  return NextResponse.json(body, { status });
}
