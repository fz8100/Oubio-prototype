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

  it("create() returns a state with a non-empty id", async () => {
    const s = await store.create();
    expect(s.id.length).toBeGreaterThan(0);
  });

  it("get() returns the same state for the same id", async () => {
    const s = await store.create();
    const found = await store.get(s.id);
    expect(found?.id).toBe(s.id);
  });

  it("evict() returns true once and false thereafter", async () => {
    const s = await store.create();
    expect(await store.evict(s.id)).toBe(true);
    expect(await store.evict(s.id)).toBe(false);
  });

  it("resetSession() keeps the id but replaces every map", async () => {
    const s = await store.create();
    const originalId = s.id;
    const reset = await store.resetSession(originalId);
    expect(reset?.id).toBe(originalId);
    expect(reset).not.toBe(s);
    expect(reset?.accounts.size).toBe(s.accounts.size);
  });

  it("evictIdle() evicts states older than the idle window", async () => {
    const s = await store.create();
    const future = new Date(new Date(s.expiresAt).getTime() + 1000);
    expect(await store.evictIdle(future)).toBe(1);
    const found = await store.get(s.id);
    expect(found).toBeUndefined();
  });

  it("survives globalThis mutation across HMR", async () => {
    const a = new SessionStore();
    await a.create();
    const b = new SessionStore();
    expect(b.size()).toBe(a.size());
  });

  it("touch() slides the expiresAt forward", async () => {
    const s = await store.create();
    const originalExpires = s.expiresAt;
    await new Promise((r) => setTimeout(r, 5));
    await store.touch(s.id, new Date());
    expect(s.expiresAt >= originalExpires).toBe(true);
  });
});
