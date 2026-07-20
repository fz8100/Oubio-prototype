import { z } from "zod";
import { validationError } from "@/lib/errors";

export const routeIdSchema = z.string().trim().min(1).max(128);

export function parseRouteId(value: string): string {
  const parsed = routeIdSchema.safeParse(value);
  if (!parsed.success) throw validationError("Invalid route identifier");
  return parsed.data;
}

export function parseSearchParams(searchParams: URLSearchParams): Record<string, string> {
  const values: Record<string, string> = {};

  for (const key of new Set(searchParams.keys())) {
    const entries = searchParams.getAll(key);
    if (entries.length !== 1) {
      throw validationError(`Query parameter "${key}" must appear exactly once`);
    }
    values[key] = entries[0] ?? "";
  }

  return values;
}
