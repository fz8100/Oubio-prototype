import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api-client";
import {
  CANVAS_REFERENCE_STORAGE_KEY,
  LAST_COMMAND_STORAGE_KEY,
  clearStaleCanvasReference,
  loadCanvasReference,
  saveCanvasReference,
  saveLastCommand,
  loadLastCommand,
  clearLastCommand,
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

  it("rejects canvas block ids persisted as actionLogId (regression for undo flow)", () => {
    // Fixed block ids like "undo-receipt-block" must never be saved as
    // actionLogId; they would 404 on restore and produce a stale-session
    // surface. Save and load must return the real Prisma action log id.
    const storage = createStorage();
    const realActionLogId = "ckl5z8x9y0000abcd1234efgh";
    saveCanvasReference(storage, {
      kind: "action",
      actionLogId: realActionLogId,
    });
    const loaded = loadCanvasReference(storage);
    expect(loaded).toEqual({ kind: "action", actionLogId: realActionLogId });
    expect(JSON.stringify(loaded)).not.toContain("undo-receipt-block");
    expect(JSON.stringify(loaded)).not.toContain("manual-review-block");
    expect(JSON.stringify(loaded)).not.toContain("error-block");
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

describe("Last command persistence", () => {
  it("round-trips a valid command across save and load", () => {
    const storage = createStorage();
    saveLastCommand(storage, "Mark invoice INV-2026-1047 as paid.");
    expect(loadLastCommand(storage)).toBe("Mark invoice INV-2026-1047 as paid.");
    expect(storage.values.has(LAST_COMMAND_STORAGE_KEY)).toBe(true);
  });

  it("returns null when no command is persisted", () => {
    const storage = createStorage();
    expect(loadLastCommand(storage)).toBeNull();
  });

  it.each([
    "not-json",
    JSON.stringify({ command: "" }),
    JSON.stringify({ command: 42 }),
    JSON.stringify({ payload: "x" }),
  ])("clears malformed or forbidden persisted data: %s", (serialized) => {
    const storage = createStorage();
    storage.setItem(LAST_COMMAND_STORAGE_KEY, serialized);
    expect(loadLastCommand(storage)).toBeNull();
    expect(storage.values.has(LAST_COMMAND_STORAGE_KEY)).toBe(false);
  });

  it("clears the persisted command when clearLastCommand is called", () => {
    const storage = createStorage();
    saveLastCommand(storage, "Show pending invoices.");
    expect(storage.values.has(LAST_COMMAND_STORAGE_KEY)).toBe(true);
    clearLastCommand(storage);
    expect(storage.values.has(LAST_COMMAND_STORAGE_KEY)).toBe(false);
  });
});
