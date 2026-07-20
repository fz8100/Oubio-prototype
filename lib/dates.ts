import { isDemoMode, getDemoNow } from "./env";
import { DATE_ONLY_PATTERN } from "./date-only";

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function assertValidDate(date: Date): void {
  if (Number.isNaN(date.getTime())) throw new RangeError("A valid date is required.");
}

/**
 * Get the current application time.
 * When DEMO_MODE=true, returns the fixed DEMO_NOW value.
 * When DEMO_MODE=false, returns the real current time.
 */
export function getAppNow(): Date {
  if (isDemoMode()) {
    return getDemoNow();
  }
  return new Date();
}

/**
 * Get the start of the current month in UTC.
 */
export function startOfUtcMonth(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

/**
 * Get the start of the next month in UTC.
 */
export function startOfNextUtcMonth(date: Date): Date {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  if (month === 11) {
    return new Date(Date.UTC(year + 1, 0, 1));
  }
  return new Date(Date.UTC(year, month + 1, 1));
}

/**
 * Parse a date string to a Date. Returns null for invalid input.
 */
export function parseDateOnly(input: string): Date | null {
  const match = DATE_ONLY_PATTERN.exec(input);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }
  return parsed;
}

export const parseDateSafe = parseDateOnly;

/**
 * Convert a validated YYYY-MM-DD string to a UTC midnight Date.
 * Throws if the input is not a valid date-only string.
 */
export function utcMidnightFromDateOnly(dateStr: string): Date {
  const d = parseDateOnly(dateStr);
  if (!d) throw new RangeError(`Invalid YYYY-MM-DD date: ${dateStr}`);
  return d;
}

export function utcMidnightFromCanonicalDate(value: string): Date {
  const dateOnly = value.endsWith("T00:00:00.000Z") ? value.slice(0, 10) : value;
  return utcMidnightFromDateOnly(dateOnly);
}

/**
 * Return the UTC midnight of the day after a YYYY-MM-DD date string.
 * This provides a half-open upper boundary for date range queries.
 */
export function startOfFollowingUtcDayFromString(dateStr: string): Date {
  const d = utcMidnightFromDateOnly(dateStr);
  const next = new Date(d);
  next.setUTCDate(next.getUTCDate() + 1);
  return next;
}

export function serializeDateOnly(date: Date): string {
  assertValidDate(date);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Format a date to a human-readable string.
 */
export function formatDate(date: Date): string {
  assertValidDate(date);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/**
 * Format a date to a short string (e.g. "Jul 24, 2026").
 */
export function formatDateShort(date: Date): string {
  return formatDate(date);
}

/**
 * Check if a date is within 14 calendar days from the reference date.
 * "Due within 14 days" = due on or after the reference date and before
 * the start of the fifteenth following calendar day.
 */
export function isDueWithinDays(
  dueDate: Date,
  referenceDate: Date,
  days: number = 14,
): boolean {
  assertValidDate(dueDate);
  assertValidDate(referenceDate);
  if (!Number.isInteger(days) || days < 0)
    throw new RangeError("Days must be a non-negative integer.");

  const start = startOfUtcDay(referenceDate);
  const upperExclusive = new Date(start);
  upperExclusive.setUTCDate(upperExclusive.getUTCDate() + days + 1);
  const dueDay = startOfUtcDay(dueDate);

  return dueDay >= start && dueDay < upperExclusive;
}

/**
 * Check if a date falls within the same calendar month as the reference date.
 */
export function isInSameMonth(date: Date, referenceDate: Date): boolean {
  return (
    date.getUTCFullYear() === referenceDate.getUTCFullYear() &&
    date.getUTCMonth() === referenceDate.getUTCMonth()
  );
}
