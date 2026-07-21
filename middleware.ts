import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/cookies/session";
import { t } from "@/locales";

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

interface EdgeSessionState {
  expiresAt: string;
}

/**
 * Access the in-memory session store from globalThis (Edge-compatible).
 * Returns only the fields the middleware needs.
 */
function getSessionFromEdge(sessionId: string): EdgeSessionState | undefined {
  const g = globalThis as Record<string, unknown>;
  const store = g["__oubioSessionStore__"];
  if (!(store instanceof Map)) return undefined;
  const value = store.get(sessionId) as EdgeSessionState | undefined;
  return value;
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
      `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`,
    );
    return res;
  }

  // Session is valid — refresh the Max-Age and allow
  const expiresAtMs = new Date(state.expiresAt).getTime();
  const nowMs = Date.now();
  const maxAge = Math.max(0, Math.floor((expiresAtMs - nowMs) / 1000));
  const res = NextResponse.next();
  res.headers.set(
    "set-cookie",
    `${SESSION_COOKIE_NAME}=${sessionId}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax`,
  );
  return res;
}

function blockRequest(request: NextRequest, pathname: string): NextResponse {
  const isApi = pathname.startsWith("/api/");
  if (isApi) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "NO_SESSION",
          message: t("errors.noSession"),
        },
      },
      { status: 401 },
    );
  }
  // HTML route — redirect to home
  return NextResponse.redirect(new URL("/", request.url));
}

export const config = {
  matcher: [
    "/crm/:path*",
    "/workspace/:path*",
    "/api/oubio/:path*",
    "/api/accounts/:path*",
    "/api/invoices/:path*",
    "/api/dashboard",
  ],
};
