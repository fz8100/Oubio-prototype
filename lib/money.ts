/**
 * Parse an amount string (e.g. "$12,500" or "12500") to integer cents.
 * Returns null for invalid input.
 */
export function parseCents(input: string): number | null {
  const trimmed = input.trim();
  const currencyPattern = /^\$?(?:0|[1-9]\d*|[1-9]\d{0,2}(?:,\d{3})+)(?:\.\d{1,2})?$/;

  if (!currencyPattern.test(trimmed)) return null;

  const normalized = trimmed.replace(/[$,]/g, "");
  const [whole = "0", fraction = ""] = normalized.split(".");
  const cents = BigInt(whole) * BigInt(100) + BigInt(fraction.padEnd(2, "0"));

  if (cents > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  return Number(cents);
}

function assertCents(value: number): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError("Money values must be non-negative safe integer cents.");
  }
}

/**
 * Format integer cents to a display string (e.g. 1250000 -> "$12,500.00").
 */
export function formatCents(cents: number): string {
  assertCents(cents);
  const dollars = cents / 100;
  const formatted = dollars.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return formatted;
}

/**
 * Format integer cents to a compact display string without decimals (e.g. 1250000 -> "$12,500").
 */
export function formatCentsCompact(cents: number): string {
  assertCents(cents);
  const dollars = cents / 100;
  const formatted = dollars.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
  return formatted;
}

/**
 * Sum an array of cents values.
 */
export function sumCents(values: number[]): number {
  return values.reduce((total, value) => {
    assertCents(value);
    const nextTotal = total + value;
    assertCents(nextTotal);
    return nextTotal;
  }, 0);
}
