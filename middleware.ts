import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, parseSessionCookie } from "@/lib/cookies/session";
import { t } from "@/locales";

/**
 * Cache-Control that forbids storage by any shared cache (CloudFront) and the
 * browser. Every response this middleware produces carries a user-specific
 * session Set-Cookie, so it MUST NOT be cached — otherwise the CDN stores one
 * visitor's cookie inside the (otherwise static) page and replays it to every
 * other visitor, silently hijacking/clearing their session on refresh.
 */
const NO_STORE = "private, no-cache, no-store, max-age=0, must-revalidate";

/**
 * Neutralize any upstream cache directive (Next.js emits `s-maxage=31536000`
 * for statically-optimized routes like /crm and /workspace) so a response that
 * sets a session cookie can never be stored by CloudFront.
 */
function preventCaching(res: NextResponse): void {
  res.headers.set("Cache-Control", NO_STORE);
  res.headers.set("CDN-Cache-Control", NO_STORE);
  res.headers.set("Vercel-CDN-Cache-Control", NO_STORE);
}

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
 * Read the session cookie from the request. The Next.js `request.cookies`
 * API is available in the Edge runtime middleware.
 */
function readSessionCookie(request: NextRequest): string | null {
  return request.cookies.get(SESSION_COOKIE_NAME)?.value ?? null;
}

export function middleware(request: NextRequest): NextResponse {
  const pathname = request.nextUrl.pathname;

  // Exempt paths that handle their own session lifecycle
  if (isExempt(pathname)) {
    return NextResponse.next();
  }

  const cookieValue = readSessionCookie(request);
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
  preventCaching(res);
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
  // Redirects and 401s are per-request auth decisions — never cache them.
  preventCaching(res);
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
