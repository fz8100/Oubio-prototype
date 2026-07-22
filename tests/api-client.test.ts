import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { apiGet, apiRequest, ApiError } from "@/lib/api-client";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

function noSessionResponse(): Response {
  return jsonResponse(
    { ok: false, error: { code: "NO_SESSION", message: "No active session." } },
    401,
  );
}

afterEach(() => vi.unstubAllGlobals());

describe("API client runtime validation", () => {
  it("returns a validated success payload", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ ok: true, data: { id: "record-1" } })),
        ),
    );
    await expect(
      apiGet("/api/test", z.object({ id: z.string() }).strict()),
    ).resolves.toEqual({ id: "record-1" });
  });

  it("preserves typed server errors and recovery guidance", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            ok: false,
            error: {
              code: "CONFLICT",
              message: "The record changed.",
              recovery: "Reload the record.",
            },
          }),
          { status: 409 },
        ),
      ),
    );

    const error = await apiGet("/api/test", z.string()).catch(
      (caught: unknown) => caught,
    );
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: "CONFLICT", recovery: "Reload the record." });
  });

  it.each([
    { ok: true, data: { id: 123 } },
    { ok: true, data: { id: "record-1" }, extra: true },
    { ok: false, error: { code: "CONFLICT" } },
    { unexpected: true },
  ])("rejects malformed envelopes and payloads", async (payload) => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify(payload))),
    );
    await expect(
      apiGet("/api/test", z.object({ id: z.string() }).strict()),
    ).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  });
});

describe("API client session self-healing", () => {
  it("starts a fresh session and retries once on NO_SESSION", async () => {
    const fetchMock = vi
      .fn()
      // 1. original request → stale session
      .mockResolvedValueOnce(noSessionResponse())
      // 2. session/start → succeeds
      .mockResolvedValueOnce(jsonResponse({ ok: true, data: { sessionId: "s1" } }))
      // 3. retried original request → succeeds
      .mockResolvedValueOnce(jsonResponse({ ok: true, data: { id: "record-1" } }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      apiRequest("/api/oubio/run", z.object({ id: z.string() }).strict(), {
        method: "POST",
        body: "{}",
      }),
    ).resolves.toEqual({ id: "record-1" });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1]?.[0]).toBe("/api/oubio/session/start");
  });

  it("does not retry the session/start call itself", async () => {
    const fetchMock = vi.fn().mockResolvedValue(noSessionResponse());
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      apiRequest("/api/oubio/session/start", z.object({ id: z.string() }).strict(), {
        method: "POST",
      }),
    ).rejects.toMatchObject({ code: "NO_SESSION" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("surfaces the original error when session start fails", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(noSessionResponse())
      .mockResolvedValueOnce(jsonResponse({ ok: false }, 500));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      apiRequest("/api/oubio/run", z.object({ id: z.string() }).strict(), {
        method: "POST",
      }),
    ).rejects.toMatchObject({ code: "NO_SESSION" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
