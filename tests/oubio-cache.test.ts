import { describe, expect, it } from "vitest";
import { consumeOubioCachesDirty, markOubioCachesDirty } from "@/lib/oubio-cache";

function createStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
  };
}

describe("Oubio cache dirty flag", () => {
  it("returns false when no flag is set", () => {
    expect(consumeOubioCachesDirty()).toBe(false);
  });

  it("returns true once after mark, then false after consume", () => {
    const storage = createStorage();
    const original = (globalThis as { window?: Window }).window;
    (globalThis as { window?: Window }).window = {
      sessionStorage: storage,
    } as unknown as Window;
    try {
      markOubioCachesDirty();
      expect(consumeOubioCachesDirty()).toBe(true);
      expect(consumeOubioCachesDirty()).toBe(false);
    } finally {
      if (original) {
        (globalThis as { window?: Window }).window = original;
      } else {
        delete (globalThis as { window?: Window }).window;
      }
    }
  });

  it("survives multiple marks but consumes a single time", () => {
    const storage = createStorage();
    const original = (globalThis as { window?: Window }).window;
    (globalThis as { window?: Window }).window = {
      sessionStorage: storage,
    } as unknown as Window;
    try {
      markOubioCachesDirty();
      markOubioCachesDirty();
      expect(consumeOubioCachesDirty()).toBe(true);
      expect(consumeOubioCachesDirty()).toBe(false);
    } finally {
      if (original) {
        (globalThis as { window?: Window }).window = original;
      } else {
        delete (globalThis as { window?: Window }).window;
      }
    }
  });
});
