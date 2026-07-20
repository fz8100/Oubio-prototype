import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors";
import { parseRouteId, parseSearchParams } from "@/lib/http/request-validation";
import { invoiceFilterSchema } from "@/lib/queries/invoices";

describe("HTTP request validation", () => {
  it("rejects unknown and duplicate query parameters", () => {
    expect(() =>
      invoiceFilterSchema.parse(parseSearchParams(new URLSearchParams("unknown=1"))),
    ).toThrow();
    expect(() =>
      parseSearchParams(new URLSearchParams("status=Paid&status=Pending")),
    ).toThrow(AppError);
  });

  it.each(["1e3", "1.5", "9007199254740992", "-1", "0", ""])(
    "rejects an unsafe amount value: %s",
    (minimumAmountCents) => {
      expect(invoiceFilterSchema.safeParse({ minimumAmountCents }).success).toBe(false);
    },
  );

  it("accepts a safe integer amount string", () => {
    const parsed = invoiceFilterSchema.parse({ minimumAmountCents: "500000" });
    expect(parsed.minimumAmountCents).toBe(500000);
  });

  it.each(["", "   "])("rejects an invalid route ID", (id) => {
    expect(() => parseRouteId(id)).toThrow(AppError);
  });

  it("preserves a valid missing-entity ID for not-found handling", () => {
    expect(parseRouteId("missing-record")).toBe("missing-record");
  });
});
