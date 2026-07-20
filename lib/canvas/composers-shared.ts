import { getAppNow } from "@/lib/dates";

export function nextId(prefix: string): string {
  return `${prefix}-${getAppNow()
    .toISOString()
    .replace(/[^0-9]/g, "")}`;
}

export function generatedAt(): string {
  return getAppNow().toISOString();
}
