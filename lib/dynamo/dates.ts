/**
 * Date encoding helpers for DynamoDB sort keys.
 * SK values must be deterministic, sortable, and use ASCII characters only.
 */

export function isoOf(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return date.toISOString();
}

export function inverseIso(value: Date | string): string {
  const iso = isoOf(value);
  return iso.replace(/[T:]/g, "-").replace(/\./g, "-");
}
