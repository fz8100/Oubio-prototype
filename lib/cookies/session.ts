import { NextRequest, NextResponse } from "next/server";
import { getAppNow } from "@/lib/dates";
import { isProductionEnv } from "@/lib/env";
import { SESSION_MAX_AGE_SECONDS } from "@/lib/session/types";

export const SESSION_COOKIE_NAME = "oubio_sid";

/**
 * Read the session id from the request cookie.
 * Returns null if the cookie is absent or empty.
 */
export function getSessionIdFromRequest(req: NextRequest): string | null {
  return req.cookies.get(SESSION_COOKIE_NAME)?.value ?? null;
}

/**
 * Build the cookie options shared by all session cookie helpers.
 * Pass `now` to override the clock (useful in tests).
 */
function cookieOptions(
  expiresAt?: Date,
  now?: Date,
): {
  httpOnly: boolean;
  sameSite: "lax";
  path: string;
  secure: boolean;
  maxAge: number;
} {
  const clock = now ?? getAppNow();
  const maxAge = expiresAt
    ? Math.floor((expiresAt.getTime() - clock.getTime()) / 1000)
    : SESSION_MAX_AGE_SECONDS;
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: isProductionEnv(),
    maxAge: Math.max(0, maxAge),
  };
}

/**
 * Set the session cookie on a response for a newly created session.
 */
export function setSessionCookie(
  res: NextResponse,
  sessionId: string,
  expiresAt: Date,
  now?: Date,
): void {
  res.cookies.set(SESSION_COOKIE_NAME, sessionId, cookieOptions(expiresAt, now));
}

/**
 * Refresh the session cookie Max-Age based on the current expiresAt.
 * Sets the same cookie value again with a new expiry.
 */
export function refreshSessionCookie(
  res: NextResponse,
  sessionId: string,
  expiresAt: Date,
  now?: Date,
): void {
  res.cookies.set(SESSION_COOKIE_NAME, sessionId, cookieOptions(expiresAt, now));
}

/**
 * Clear the session cookie by setting Max-Age=0.
 */
export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, "", { ...cookieOptions(), maxAge: 0 });
}
