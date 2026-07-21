import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, parseSessionCookie } from "@/lib/cookies/session";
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
  const allCookies = request.cookies.getAll();

  // Debug header so we can inspect the middleware state from the client.
  const debug = cookieValue
    ? `len=${cookieValue.length} parsed=${parsed ? "yes" : "no"} all=${allCookies.length}`
    : `no-cookie all=${allCookies.length} names=${allCookies.map((c) => c.name).join(",")}`;

  // No cookie / malformed / expired → block
  if (!parsed) {
    const res = blockRequest(request, pathname, Boolean(cookieValue));
    res.headers.set("x-oubio-mw", debug);
    return res;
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
  res.headers.set("x-oubio-mw", `ok sid=${parsed.sessionId.slice(0, 8)}`);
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
