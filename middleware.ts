import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/cookies/session";

const EXEMPT_PATHS = [
  "/api/oubio/session/start",
  "/api/oubio/session/end",
  "/api/oubio/session/reset",
  "/api/oubio/session",
  "/api/oubio/reset",
];

/**
 * Check whether the request path is exempted from session checks.
 */
function isExempt(pathname: string): boolean {
  return EXEMPT_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

/**
 * Read a cookie value from the raw Cookie header.
 * This avoids importing Next.js cookie utilities that may not be
 * available in the Edge runtime.
 */
function readCookieFromHeader(request: NextRequest, name: string): string | null {
  const cookieHeader = request.headers.get("cookie") ?? "";
  const cookies = cookieHeader.split(";").map((c) => c.trim());
  for (const cookie of cookies) {
    const eq = cookie.indexOf("=");
    if (eq === -1) continue;
    const key = cookie.slice(0, eq).trim();
    if (key === name) return cookie.slice(eq + 1).trim();
  }
  return null;
}

/**
 * Access the in-memory session store from globalThis (Edge-compatible).
 */
function getSessionFromEdge(sessionId: string): unknown {
  const g = globalThis as Record<string, unknown>;
  const store = g["__oubioSessionStore__"];
  if (!(store instanceof Map)) return undefined;
  return store.get(sessionId);
}

export function middleware(request: NextRequest): NextResponse {
  const pathname = request.nextUrl.pathname;

  // Exempt paths that handle their own session lifecycle
  if (isExempt(pathname)) {
    return NextResponse.next();
  }

  const sessionId = readCookieFromHeader(request, SESSION_COOKIE_NAME);

  // No cookie → block the request
  if (!sessionId) {
    return blockRequest(request, pathname);
  }

  // Cookie present but session not in store → block and clear
  const state = getSessionFromEdge(sessionId);
  if (!state) {
    const res = blockRequest(request, pathname);
    res.headers.set(
      "set-cookie",
      `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=lax`,
    );
    return res;
  }

  // Session is valid — allow
  return NextResponse.next();
}

function blockRequest(request: NextRequest, pathname: string): NextResponse {
  const isApi = pathname.startsWith("/api/");
  if (isApi) {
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
  // HTML route — redirect to home
  return NextResponse.redirect(new URL("/", request.url));
}

export const config = {
  matcher: ["/crm/:path*", "/workspace/:path*", "/api/oubio/:path*"],
};
