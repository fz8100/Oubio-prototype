import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, parseSessionCookie } from "@/lib/cookies/session";
import { t } from "@/locales";

// Force fresh build: invalidate any stale Amplify build cache.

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

export function middleware(request: NextRequest): NextResponse {
  const pathname = request.nextUrl.pathname;

  // Exempt paths that handle their own session lifecycle
  if (isExempt(pathname)) {
    return NextResponse.next();
  }

  const cookieValue = readCookieFromHeader(request, SESSION_COOKIE_NAME);
  const parsed = parseSessionCookie(cookieValue);

  // No cookie / malformed / expired → block
  if (!parsed) {
    return blockRequest(request, pathname, Boolean(cookieValue));
  }

  // Session is valid — refresh the Max-Age and allow
  const nowMs = Date.now();
  const maxAge = Math.max(0, Math.floor((parsed.expiresAt.getTime() - nowMs) / 1000));
  const res = NextResponse.next();
  res.headers.set(
    "set-cookie",
    `${SESSION_COOKIE_NAME}=${parsed.sessionId}.${parsed.expiresAt.getTime()}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${
      request.nextUrl.protocol === "https:" ? "; Secure" : ""
    }`,
  );
  return res;
}

function blockRequest(
  request: NextRequest,
  pathname: string,
  hadMalformedCookie: boolean,
): NextResponse {
  const res = (() => {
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
  })();
  if (hadMalformedCookie) {
    res.headers.set(
      "set-cookie",
      `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`,
    );
  }
  return res;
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
