import { z } from "zod";
import { ApiError } from "@/lib/api-client";

export const persistedCanvasReferenceSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("action"), actionLogId: z.string().min(1) }).strict(),
  z.object({ kind: z.literal("pending"), pendingActionId: z.string().min(1) }).strict(),
]);

export type PersistedCanvasReference = z.infer<typeof persistedCanvasReferenceSchema>;

export const CANVAS_REFERENCE_STORAGE_KEY = "oubio.canvas.reference";
export const LAST_COMMAND_STORAGE_KEY = "oubio.last.command";

const lastCommandSchema = z.object({ command: z.string().min(1).max(2000) }).strict();

export function saveCanvasReference(
  storage: Pick<Storage, "setItem">,
  reference: PersistedCanvasReference,
): void {
  const validated = persistedCanvasReferenceSchema.parse(reference);
  storage.setItem(CANVAS_REFERENCE_STORAGE_KEY, JSON.stringify(validated));
}

export function loadCanvasReference(
  storage: Pick<Storage, "getItem" | "removeItem">,
): PersistedCanvasReference | null {
  const serialized = storage.getItem(CANVAS_REFERENCE_STORAGE_KEY);
  if (!serialized) return null;

  try {
    const parsed = persistedCanvasReferenceSchema.safeParse(JSON.parse(serialized));
    if (parsed.success) return parsed.data;
  } catch {
    // Invalid user-controlled session data is cleared below.
  }

  storage.removeItem(CANVAS_REFERENCE_STORAGE_KEY);
  return null;
}

export function clearCanvasReference(storage: Pick<Storage, "removeItem">): void {
  storage.removeItem(CANVAS_REFERENCE_STORAGE_KEY);
}

export function clearStaleCanvasReference(
  storage: Pick<Storage, "removeItem">,
  error: unknown,
): boolean {
  if (!(error instanceof ApiError) || error.code !== "NOT_FOUND") return false;
  clearCanvasReference(storage);
  return true;
}

export function saveLastCommand(
  storage: Pick<Storage, "setItem">,
  command: string,
): void {
  const validated = lastCommandSchema.parse({ command });
  storage.setItem(LAST_COMMAND_STORAGE_KEY, JSON.stringify(validated));
}

export function loadLastCommand(
  storage: Pick<Storage, "getItem" | "removeItem">,
): string | null {
  const serialized = storage.getItem(LAST_COMMAND_STORAGE_KEY);
  if (!serialized) return null;

  try {
    const parsed = lastCommandSchema.safeParse(JSON.parse(serialized));
    if (parsed.success) return parsed.data.command;
  } catch {
    // Invalid user-controlled session data is cleared below.
  }

  storage.removeItem(LAST_COMMAND_STORAGE_KEY);
  return null;
}

export function clearLastCommand(storage: Pick<Storage, "removeItem">): void {
  storage.removeItem(LAST_COMMAND_STORAGE_KEY);
}
