import { beforeEach, describe, expect, it } from "vitest";
import { middleware } from "../middleware";
import { sessionStore } from "@/lib/session";
import { NextRequest } from "next/server";

beforeEach(() => {
  sessionStore.evictAll();
});

describe("middleware", () => {
  it("redirects HTML routes to / when the cookie is missing", async () => {
    const req = new NextRequest("http://x/crm");
    const res = await middleware(req);
    expect(res.headers.get("location")).toBe("http://x/");
  });

  it("returns 401 for /api/oubio/run when the cookie is missing", async () => {
    const req = new NextRequest("http://x/api/oubio/run");
    const res = await middleware(req);
    expect(res.status).toBe(401);
  });

  it("does NOT redirect the four session routes", async () => {
    for (const path of [
      "/api/oubio/session/start",
      "/api/oubio/session/end",
      "/api/oubio/session/reset",
      "/api/oubio/session",
    ]) {
      const req = new NextRequest(`http://x${path}`);
      const res = await middleware(req);
      expect(res.status).not.toBe(401);
    }
  });

  it("does NOT redirect /api/oubio/reset (founder sandbox path)", async () => {
    const req = new NextRequest("http://x/api/oubio/reset", { method: "POST" });
    const res = await middleware(req);
    expect(res.status).not.toBe(401);
  });

  it("clears the cookie and redirects when the cookie is malformed", async () => {
    const req = new NextRequest("http://x/crm", {
      headers: { cookie: "oubio_sid=not-a-valid-cookie" },
    });
    const res = await middleware(req);
    expect(res.headers.get("location")).toBe("http://x/");
    expect(res.headers.get("set-cookie")).toMatch(/Max-Age=0/);
  });

  it("clears the cookie and redirects when the cookie is expired", async () => {
    const past = Date.now() - 1_000;
    const req = new NextRequest("http://x/crm", {
      headers: { cookie: `oubio_sid=any-id.${past}` },
    });
    const res = await middleware(req);
    expect(res.headers.get("location")).toBe("http://x/");
    expect(res.headers.get("set-cookie")).toMatch(/Max-Age=0/);
  });

  it("allows and refreshes the cookie when the embedded expiry is in the future", async () => {
    const future = Date.now() + 60_000;
    const req = new NextRequest("http://x/crm", {
      headers: { cookie: `oubio_sid=test-id.${future}` },
    });
    const res = await middleware(req);
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("set-cookie")).toMatch(/oubio_sid=test-id/);
    expect(res.headers.get("set-cookie")).toMatch(/Max-Age=\d+/);
  });

  it("forbids shared-cache storage on any response that sets a session cookie", async () => {
    const future = Date.now() + 60_000;
    const req = new NextRequest("http://x/crm", {
      headers: { cookie: `oubio_sid=test-id.${future}` },
    });
    const res = await middleware(req);
    // A Set-Cookie response must never be cached by CloudFront/Next, or the
    // cookie leaks into the shared cache and hijacks other visitors' sessions.
    expect(res.headers.get("set-cookie")).toMatch(/oubio_sid=test-id/);
    expect(res.headers.get("cache-control")).toMatch(/no-store/);
    expect(res.headers.get("cdn-cache-control")).toMatch(/no-store/);
  });

  it("marks the block/redirect response as non-cacheable", async () => {
    const req = new NextRequest("http://x/crm");
    const res = await middleware(req);
    expect(res.headers.get("location")).toBe("http://x/");
    expect(res.headers.get("cache-control")).toMatch(/no-store/);
  });
});
