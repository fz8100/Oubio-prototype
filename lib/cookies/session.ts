import { NextRequest, NextResponse } from "next/server";
import { isProductionEnv } from "@/lib/env";
import { SESSION_MAX_AGE_SECONDS } from "@/lib/session/types";

export const SESSION_COOKIE_NAME = "oubio_sid";

/**
 * Encoded session cookie format: `<sessionId>.<expiresAtUnixMs>`.
 * The expiry is embedded so the Edge runtime middleware can verify
 * the session without needing to consult the in-memory Node.js
 * session store (Edge and Node runtimes do not share `globalThis`).
 */
const SESSION_COOKIE_DELIMITER = ".";

export interface ParsedSessionCookie {
  sessionId: string;
  expiresAt: Date;
}

/**
 * Parse a session cookie value into its parts.
 * Returns null when the value is missing, malformed, or expired.
 *
 * Expiry is compared against real wall-clock time. HTTP cookies
 * operate in real time across the browser, the Node.js runtime,
 * and the Edge runtime middleware — never against the demo clock.
 * The `now` parameter is exposed for tests that need a fixed clock.
 */
export function parseSessionCookie(
  value: string | null | undefined,
  now?: Date,
): ParsedSessionCookie | null {
  if (!value) return null;
  const idx = value.lastIndexOf(SESSION_COOKIE_DELIMITER);
  if (idx <= 0 || idx === value.length - 1) return null;
  const sessionId = value.slice(0, idx);
  const expiryMs = Number(value.slice(idx + 1));
  if (!Number.isFinite(expiryMs) || expiryMs <= 0) return null;
  if (!sessionId) return null;
  const expiresAt = new Date(expiryMs);
  const clock = (now ?? new Date()).getTime();
  if (expiresAt.getTime() <= clock) return null;
  return { sessionId, expiresAt };
}

/**
 * Read the session id from the request cookie.
 * Returns null if the cookie is absent, malformed, or expired.
 */
export function getSessionIdFromRequest(req: NextRequest): string | null {
  return (
    parseSessionCookie(req.cookies.get(SESSION_COOKIE_NAME)?.value)?.sessionId ?? null
  );
}

/**
 * Encode a session id + expiry for the cookie value.
 */
function encodeSessionCookieValue(sessionId: string, expiresAt: Date): string {
  return `${sessionId}${SESSION_COOKIE_DELIMITER}${expiresAt.getTime()}`;
}

/**
 * Build the cookie options shared by all session cookie helpers.
 * The Max-Age is always computed against real wall-clock time
 * (HTTP cookies operate in real time across the browser, the
 * Node.js runtime, and the Edge runtime middleware). The
 * `state.expiresAt` from the in-memory store is intentionally
 * not used here — it is on the demo clock for sliding-expiration
 * store eviction and would render the cookie already-expired
 * before the browser ever sees it.
 *
 * Pass `now` to override the clock (useful in tests).
 */
function cookieOptions(
  expiresAt: Date,
  now?: Date,
): {
  httpOnly: boolean;
  sameSite: "lax";
  path: string;
  secure: boolean;
  maxAge: number;
} {
  const clock = (now ?? new Date()).getTime();
  const maxAge = Math.floor((expiresAt.getTime() - clock) / 1000);
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: isProductionEnv(),
    maxAge: Math.max(0, maxAge),
  };
}

/**
 * Compute the real-time expiry used for the cookie. The session's
 * `state.expiresAt` is on the demo clock; the cookie must be on
 * real time so the Edge middleware can verify it without seeing
 * the in-memory store.
 */
function realTimeCookieExpiry(now?: Date): Date {
  return new Date((now ?? new Date()).getTime() + SESSION_MAX_AGE_SECONDS * 1000);
}

/**
 * Set the session cookie on a response for a newly created session.
 * The value encodes both the session id and its real-time expiry
 * so the Edge runtime middleware can verify the cookie without
 * consulting the Node.js session store.
 */
export function setSessionCookie(
  res: NextResponse,
  sessionId: string,
  _sessionExpiresAt: Date,
  now?: Date,
): void {
  const cookieExpiresAt = realTimeCookieExpiry(now);
  res.cookies.set(
    SESSION_COOKIE_NAME,
    encodeSessionCookieValue(sessionId, cookieExpiresAt),
    cookieOptions(cookieExpiresAt, now),
  );
}

/**
 * Refresh the session cookie Max-Age. Replaces the embedded expiry
 * with a new real-time value (sliding expiration from now).
 */
export function refreshSessionCookie(
  res: NextResponse,
  sessionId: string,
  _sessionExpiresAt: Date,
  now?: Date,
): void {
  const cookieExpiresAt = realTimeCookieExpiry(now);
  res.cookies.set(
    SESSION_COOKIE_NAME,
    encodeSessionCookieValue(sessionId, cookieExpiresAt),
    cookieOptions(cookieExpiresAt, now),
  );
}

/**
 * Clear the session cookie by setting Max-Age=0.
 */
export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: isProductionEnv(),
    maxAge: 0,
  });
}
