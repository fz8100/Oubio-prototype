import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api-client";
import {
  CANVAS_REFERENCE_STORAGE_KEY,
  clearStaleCanvasReference,
  loadCanvasReference,
  saveCanvasReference,
} from "@/lib/canvas/persistence";

function createStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
    values,
  };
}

describe("Canvas reference persistence", () => {
  it.each([
    { kind: "action" as const, actionLogId: "log-1" },
    { kind: "pending" as const, pendingActionId: "pending-1" },
  ])("round-trips only a validated reference: %o", (reference) => {
    const storage = createStorage();
    saveCanvasReference(storage, reference);
    expect(loadCanvasReference(storage)).toEqual(reference);
    expect(storage.values.get(CANVAS_REFERENCE_STORAGE_KEY)).not.toContain("payload");
  });

  it.each([
    "not-json",
    JSON.stringify({ kind: "action", actionLogId: "" }),
    JSON.stringify({ kind: "pending", pendingActionId: "p1", payload: {} }),
    JSON.stringify({ kind: "snapshot", document: {} }),
  ])("clears malformed or forbidden persisted data", (serialized) => {
    const storage = createStorage();
    storage.setItem(CANVAS_REFERENCE_STORAGE_KEY, serialized);
    expect(loadCanvasReference(storage)).toBeNull();
    expect(storage.values.has(CANVAS_REFERENCE_STORAGE_KEY)).toBe(false);
  });

  it("clears a stale NOT_FOUND reference and leaves other errors untouched", () => {
    const staleStorage = createStorage();
    staleStorage.setItem(CANVAS_REFERENCE_STORAGE_KEY, "stored");
    expect(
      clearStaleCanvasReference(
        staleStorage,
        new ApiError("NOT_FOUND", "Missing reference"),
      ),
    ).toBe(true);
    expect(staleStorage.values.size).toBe(0);

    const retryableStorage = createStorage();
    retryableStorage.setItem(CANVAS_REFERENCE_STORAGE_KEY, "stored");
    expect(
      clearStaleCanvasReference(
        retryableStorage,
        new ApiError("INTERNAL_ERROR", "Try again"),
      ),
    ).toBe(false);
    expect(retryableStorage.values.size).toBe(1);
  });
});
