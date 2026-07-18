import { describe, it, expect } from "vitest";
import { parseCents, formatCents, formatCentsCompact, sumCents } from "@/lib/money";

describe("parseCents", () => {
  it("parses plain dollar amount", () => {
    expect(parseCents("12500")).toBe(1250000);
  });

  it("parses formatted dollar amount with $ and comma", () => {
    expect(parseCents("$12,500")).toBe(1250000);
  });

  it("parses zero", () => {
    expect(parseCents("0")).toBe(0);
  });

  it("parses $0", () => {
    expect(parseCents("$0")).toBe(0);
  });

  it("handles decimal", () => {
    expect(parseCents("12.50")).toBe(1250);
  });

  it("rejects negative values", () => {
    expect(parseCents("-100")).toBeNull();
  });

  it("rejects non-numeric input", () => {
    expect(parseCents("abc")).toBeNull();
  });

  it("rejects empty string", () => {
    expect(parseCents("")).toBeNull();
  });

  it.each(["1.999", "1,2,3", "1e3", "+12", "$ 12"])(
    "rejects malformed currency %s",
    (value) => {
      expect(parseCents(value)).toBeNull();
    },
  );

  it("rejects values outside the safe integer-cent range", () => {
    expect(parseCents("90071992547410")).toBeNull();
  });
});

describe("formatCents", () => {
  it("formats 1250000 to $12,500.00", () => {
    expect(formatCents(1250000)).toBe("$12,500.00");
  });

  it("formats 0 to $0.00", () => {
    expect(formatCents(0)).toBe("$0.00");
  });

  it("formats 500 to $5.00", () => {
    expect(formatCents(500)).toBe("$5.00");
  });

  it.each([1.5, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects invalid cent value %s",
    (cents) => {
      expect(() => formatCents(cents)).toThrow(RangeError);
    },
  );
});

describe("formatCentsCompact", () => {
  it("formats 1250000 to $12,500", () => {
    expect(formatCentsCompact(1250000)).toBe("$12,500");
  });

  it("formats 0 to $0", () => {
    expect(formatCentsCompact(0)).toBe("$0");
  });
});

describe("sumCents", () => {
  it("sums multiple values", () => {
    expect(sumCents([100, 200, 300])).toBe(600);
  });

  it("returns 0 for empty array", () => {
    expect(sumCents([])).toBe(0);
  });

  it("rejects fractional cents", () => {
    expect(() => sumCents([100.5])).toThrow(RangeError);
  });
});
