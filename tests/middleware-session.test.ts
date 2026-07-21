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

  it("clears the cookie and redirects when the session is evicted", async () => {
    const s = sessionStore.create();
    sessionStore.evict(s.id);
    const req = new NextRequest("http://x/crm", {
      headers: { cookie: `oubio_sid=${s.id}` },
    });
    const res = await middleware(req);
    expect(res.headers.get("location")).toBe("http://x/");
    expect(res.headers.get("set-cookie")).toMatch(/Max-Age=0/);
  });
});
