import { describe, expect, it } from "vitest";
import { z } from "zod";
import { apiResponseSchema, conflict, notFound, ok, toHttpError } from "@/lib/errors";

describe("API response and error contracts", () => {
  const responseSchema = apiResponseSchema(z.object({ id: z.string() }).strict());

  it("validates exact successful response envelopes", () => {
    expect(responseSchema.parse(ok({ id: "invoice-1" }))).toEqual({
      ok: true,
      data: { id: "invoice-1" },
    });
    expect(() =>
      responseSchema.parse({ ok: true, data: { id: "invoice-1" }, debug: true }),
    ).toThrow();
  });

  it("maps stable error codes to consistent HTTP statuses", () => {
    expect(toHttpError(notFound("Invoice")).status).toBe(404);
    expect(toHttpError(conflict("Database version mismatch")).status).toBe(409);
  });

  it("never exposes internal error details", () => {
    const result = toHttpError(new Error("Database password leaked in stack"));
    expect(result.status).toBe(500);
    expect(result.body).toEqual({
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred. Please try again.",
      },
    });
    expect(JSON.stringify(result)).not.toContain("password");
  });
});
