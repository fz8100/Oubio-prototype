import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { apiGet, ApiError } from "@/lib/api-client";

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
