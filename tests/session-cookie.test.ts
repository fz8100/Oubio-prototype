import { describe, expect, it, vi } from "vitest";
import {
  SESSION_COOKIE_NAME,
  clearSessionCookie,
  getSessionIdFromRequest,
  setSessionCookie,
  refreshSessionCookie,
} from "@/lib/cookies/session";
import { NextRequest, NextResponse } from "next/server";

function makeRes() {
  return NextResponse.json({ ok: true });
}

describe("session cookie helpers", () => {
  it("setSessionCookie emits HttpOnly, SameSite=Lax, Path=/, Max-Age=1800", () => {
    const res = makeRes();
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
    setSessionCookie(res, "abc-123", expiresAt);
    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`${SESSION_COOKIE_NAME}=abc-123`);
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=lax");
    expect(setCookie).toContain("Path=/");
    expect(setCookie).toMatch(/Max-Age=\d+/);
  });

  it("setSessionCookie adds Secure in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    try {
      const res = makeRes();
      setSessionCookie(res, "abc", new Date(Date.now() + 30 * 60 * 1000));
      expect(res.headers.get("set-cookie")).toContain("Secure");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("refreshSessionCookie issues a fresh real-time expiry on every call", () => {
    const res = makeRes();
    refreshSessionCookie(res, "abc", new Date(Date.now() + 30 * 60 * 1000));
    const header = res.headers.get("set-cookie") ?? "";
    const match = header.match(/Max-Age=(\d+)/);
    expect(match).not.toBeNull();
    const value = Number(match![1]);
    // Real-time cookie is always 1800s (SESSION_MAX_AGE_SECONDS) from now.
    expect(value).toBeGreaterThanOrEqual(1799);
    expect(value).toBeLessThanOrEqual(1800);
  });

  it("clearSessionCookie produces Max-Age=0", () => {
    const res = makeRes();
    clearSessionCookie(res);
    expect(res.headers.get("set-cookie")).toMatch(/Max-Age=0/);
  });

  it("getSessionIdFromRequest reads the cookie and strips the expiry", () => {
    const future = Date.now() + 60_000;
    const req = new NextRequest("http://x/y", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=xyz.${future}` },
    });
    expect(getSessionIdFromRequest(req)).toBe("xyz");
  });

  it("getSessionIdFromRequest returns null for an expired cookie", () => {
    const past = Date.now() - 1_000;
    const req = new NextRequest("http://x/y", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=xyz.${past}` },
    });
    expect(getSessionIdFromRequest(req)).toBeNull();
  });

  it("getSessionIdFromRequest returns null when missing", () => {
    const req = new NextRequest("http://x/y");
    expect(getSessionIdFromRequest(req)).toBeNull();
  });
});
