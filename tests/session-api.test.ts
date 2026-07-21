import { beforeEach, describe, expect, it } from "vitest";
import { POST as startSession } from "@/app/api/oubio/session/start/route";
import { POST as endSession } from "@/app/api/oubio/session/end/route";
import { POST as resetSession } from "@/app/api/oubio/session/reset/route";
import { GET as getSession } from "@/app/api/oubio/session/route";
import { sessionStore } from "@/lib/session";
import { NextRequest } from "next/server";

beforeEach(() => sessionStore.evictAll());

describe("session lifecycle", () => {
  it("start creates a session and sets the cookie", async () => {
    const req = new NextRequest("http://x/api/oubio/session/start", { method: "POST" });
    const res = await startSession(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("set-cookie")).toMatch(/oubio_sid=/);
  });

  it("get returns active=true after start", async () => {
    const req = new NextRequest("http://x/api/oubio/session/start", { method: "POST" });
    const start = await startSession(req);
    const setCookie = start.headers.get("set-cookie") ?? "";
    const match = setCookie.match(/oubio_sid=([^;]+)/);
    const sid = match![1];

    const getReq = new NextRequest("http://x/api/oubio/session", {
      headers: { cookie: `oubio_sid=${sid}` },
    });
    const get = await getSession(getReq);
    expect(get.status).toBe(200);
    const body = await get.json();
    expect(body.data.active).toBe(true);
  });

  it("end clears the cookie and active becomes false", async () => {
    const startReq = new NextRequest("http://x/api/oubio/session/start", {
      method: "POST",
    });
    const start = await startSession(startReq);
    const sid = (start.headers.get("set-cookie") ?? "").match(/oubio_sid=([^;]+)/)![1]!;

    const endReq = new NextRequest("http://x/api/oubio/session/end", {
      method: "POST",
      headers: { cookie: `oubio_sid=${sid}` },
    });
    const end = await endSession(endReq);
    expect(end.status).toBe(200);

    const get = await getSession(
      new NextRequest("http://x/api/oubio/session", {
        headers: { cookie: `oubio_sid=${sid}` },
      }),
    );
    expect((await get.json()).data.active).toBe(false);
  });

  it("reset re-seeds the session without changing the id", async () => {
    const startReq = new NextRequest("http://x/api/oubio/session/start", {
      method: "POST",
    });
    const start = await startSession(startReq);
    const cookieValue = (start.headers.get("set-cookie") ?? "").match(
      /oubio_sid=([^;]+)/,
    )![1]!;
    const sid = cookieValue.split(".")[0]!;

    const resetReq = new NextRequest("http://x/api/oubio/session/reset", {
      method: "POST",
      headers: { cookie: `oubio_sid=${cookieValue}` },
    });
    const reset = await resetSession(resetReq);
    expect(reset.status).toBe(200);
    const body = await reset.json();
    expect(body.data.sessionId).toBe(sid);
  });
});
