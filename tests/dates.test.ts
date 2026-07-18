import { describe, it, expect, beforeEach } from "vitest";
import {
  startOfUtcMonth,
  startOfNextUtcMonth,
  isDueWithinDays,
  parseDateSafe,
  formatDate,
  serializeDateOnly,
  isInSameMonth,
} from "@/lib/dates";

describe("getAppNow", () => {
  beforeEach(() => {
    process.env.DEMO_MODE = "true";
    process.env.DEMO_NOW = "2026-07-18T12:00:00.000Z";
  });

  it("returns fixed DEMO_NOW in demo mode", async () => {
    // Clear the cached environment module.
    vi.resetModules();
    process.env.DEMO_MODE = "true";
    process.env.DEMO_NOW = "2026-07-18T12:00:00.000Z";
    const { getAppNow: now } = await import("@/lib/dates");
    const result = now();
    expect(result.toISOString()).toBe("2026-07-18T12:00:00.000Z");
  });

  it("returns different dates for different DEMO_NOW values", async () => {
    vi.resetModules();
    process.env.DEMO_MODE = "true";
    process.env.DEMO_NOW = "2026-08-01T00:00:00.000Z";
    const { getAppNow: now } = await import("@/lib/dates");
    expect(now().toISOString()).toBe("2026-08-01T00:00:00.000Z");
  });
});

describe("startOfUtcMonth", () => {
  it("returns first day of month", () => {
    const date = new Date("2026-07-18T12:00:00.000Z");
    const result = startOfUtcMonth(date);
    expect(result.getUTCDate()).toBe(1);
    expect(result.getUTCMonth()).toBe(6); // July is 0-indexed = 6
  });
});

describe("startOfNextUtcMonth", () => {
  it("returns first day of next month", () => {
    const date = new Date("2026-07-18T12:00:00.000Z");
    const result = startOfNextUtcMonth(date);
    expect(result.getUTCMonth()).toBe(7); // August = 7
    expect(result.getUTCDate()).toBe(1);
  });
});

describe("isDueWithinDays", () => {
  const ref = new Date("2026-07-18T12:00:00.000Z");

  it("returns true for due date within 14 days", () => {
    const due = new Date("2026-07-24T00:00:00.000Z");
    expect(isDueWithinDays(due, ref, 14)).toBe(true);
  });

  it("returns true for due date on the boundary", () => {
    const due = new Date("2026-08-01T00:00:00.000Z");
    expect(isDueWithinDays(due, ref, 14)).toBe(true);
  });

  it("returns false for due date past 14 days", () => {
    const due = new Date("2026-08-05T00:00:00.000Z");
    expect(isDueWithinDays(due, ref, 14)).toBe(false);
  });

  it("returns false for due date before reference", () => {
    const due = new Date("2026-07-10T00:00:00.000Z");
    expect(isDueWithinDays(due, ref, 14)).toBe(false);
  });

  it("uses whole UTC calendar days rather than clock time", () => {
    expect(isDueWithinDays(new Date("2026-07-18T00:00:00.000Z"), ref, 14)).toBe(true);
    expect(isDueWithinDays(new Date("2026-08-01T23:59:59.999Z"), ref, 14)).toBe(true);
    expect(isDueWithinDays(new Date("2026-08-02T00:00:00.000Z"), ref, 14)).toBe(false);
  });
});

describe("parseDateSafe", () => {
  it("parses valid ISO date", () => {
    const result = parseDateSafe("2026-07-18");
    expect(result).not.toBeNull();
    expect(result!.getUTCFullYear()).toBe(2026);
  });

  it("returns null for invalid date", () => {
    expect(parseDateSafe("not-a-date")).toBeNull();
  });

  it("rejects timestamps and impossible calendar dates", () => {
    expect(parseDateSafe("2026-07-18T00:00:00.000Z")).toBeNull();
    expect(parseDateSafe("2026-02-30")).toBeNull();
  });

  it("serializes using UTC calendar fields", () => {
    expect(serializeDateOnly(new Date("2026-07-24T23:00:00-07:00"))).toBe("2026-07-25");
  });
});

describe("formatDate", () => {
  it("formats date correctly", () => {
    const date = new Date("2026-07-24T00:00:00.000Z");
    expect(formatDate(date)).toBe("Jul 24, 2026");
  });

  it("compares months using UTC fields", () => {
    expect(
      isInSameMonth(
        new Date("2026-08-01T00:30:00.000Z"),
        new Date("2026-08-20T12:00:00.000Z"),
      ),
    ).toBe(true);
  });
});
