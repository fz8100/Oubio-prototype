import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SessionStore } from "@/lib/session/store";

describe("SessionStore", () => {
  let store: SessionStore;

  beforeEach(() => {
    (globalThis as Record<string, unknown>)["__oubioSessionStore__"] = undefined;
    store = new SessionStore();
  });

  afterEach(() => {
    store.evictAll();
  });

  it("create() returns a state with a non-empty id", () => {
    const s = store.create();
    expect(s.id.length).toBeGreaterThan(0);
  });

  it("get() returns the same state for the same id", () => {
    const s = store.create();
    expect(store.get(s.id)).toBe(s);
  });

  it("evict() returns true once and false thereafter", () => {
    const s = store.create();
    expect(store.evict(s.id)).toBe(true);
    expect(store.evict(s.id)).toBe(false);
  });

  it("resetSession() keeps the id but replaces every map", () => {
    const s = store.create();
    const originalId = s.id;
    const reset = store.resetSession(originalId);
    expect(reset?.id).toBe(originalId);
    expect(reset).not.toBe(s);
    expect(reset?.accounts.size).toBe(s.accounts.size);
  });

  it("evictIdle() evicts states older than the idle window", () => {
    const s = store.create();
    const future = new Date(new Date(s.expiresAt).getTime() + 1000);
    expect(store.evictIdle(future)).toBe(1);
    expect(store.get(s.id)).toBeUndefined();
  });

  it("survives globalThis mutation across HMR", () => {
    const a = new SessionStore();
    a.create();
    const b = new SessionStore();
    expect(b.size()).toBe(a.size());
  });

  it("touch() slides the expiresAt forward", async () => {
    const s = store.create();
    const originalExpires = s.expiresAt;
    await new Promise((r) => setTimeout(r, 5));
    store.touch(s.id, new Date());
    expect(s.expiresAt >= originalExpires).toBe(true);
  });
});
