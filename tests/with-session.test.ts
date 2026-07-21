import { describe, expect, it } from "vitest";
import { withSession } from "@/lib/session/with-session";
import { sessionStore } from "@/lib/session";
import { NextRequest, NextResponse } from "next/server";

function makeRequest(cookie?: string) {
  return new NextRequest("http://x/y", cookie ? { headers: { cookie } } : {});
}

describe("withSession", () => {
  it("returns 401 when the cookie is missing", async () => {
    let called = false;
    const handler = async () => {
      called = true;
      return NextResponse.json({ ok: true });
    };
    const wrapped = withSession(handler);
    const res = await wrapped(makeRequest(), { params: Promise.resolve({}) });
    expect(res.status).toBe(401);
    expect(called).toBe(false);
  });

  it("enters the AsyncLocalStorage context and forwards to the handler", async () => {
    const state = sessionStore.create();
    let seen: unknown = null;
    const handler = async () => {
      const { getDataSource } = await import("@/lib/data-source");
      seen = getDataSource();
      return NextResponse.json({ ok: true });
    };
    const wrapped = withSession(handler);
    const res = await wrapped(makeRequest(`oubio_sid=${state.id}`), {
      params: Promise.resolve({}),
    });
    expect(res.status).toBe(200);
    expect(seen).not.toBeNull();
    expect((seen as { source: string }).source).toBe("session");
  });

  it("evicts and returns 401 when the session is missing in the store", async () => {
    let called = false;
    const handler = async () => {
      called = true;
      return NextResponse.json({ ok: true });
    };
    const wrapped = withSession(handler);
    const res = await wrapped(makeRequest("oubio_sid=does-not-exist"), {
      params: Promise.resolve({}),
    });
    expect(res.status).toBe(401);
    expect(called).toBe(false);
  });
});
