/**
 * Per-test setup for route handler unit tests. Each test file calls
 * `setupTestSession()` in its `beforeEach` to obtain a `request()`
 * helper that builds a `NextRequest` carrying a valid `oubio_sid`
 * cookie for the in-memory test session, and an `evict()` cleanup
 * to call from `afterEach`.
 */
import { afterEach, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/cookies/session";
import { sessionStore, type SessionState } from "@/lib/session";
import { SessionDataSource } from "@/lib/data-source/session-source";
import { setActiveDataSource } from "./test-data";
import { seedDatabase } from "@/lib/services/seed-service";

export interface RouteTestContext {
  state: SessionState;
  request: (url: string, init?: RequestInit) => NextRequest;
  evict: () => void;
}

/**
 * Set up a fresh session-backed test environment. The session is
 * registered as the active data source for `testData` so the test
 * setup and the wrapped route handler read/write from the same
 * in-memory `SessionDataSource`.
 *
 * Call this in each test file's `beforeEach`. The returned
 * `context.evict()` should be invoked from `afterEach`.
 */
export async function setupTestSession(): Promise<RouteTestContext> {
  await seedDatabase();
  sessionStore.evictAll();
  const state = await sessionStore.create();
  const ds = new SessionDataSource(state);
  setActiveDataSource(ds);

  return {
    state,
    request: (url: string, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      // Cookie expiry is in real wall-clock time (HTTP cookies don't
      // know about the demo clock). The store's session.expiresAt
      // is on the demo clock and would be rejected as expired.
      const expiry = Date.now() + 30 * 60 * 1000;
      headers.set("cookie", `${SESSION_COOKIE_NAME}=${state.id}.${expiry}`);
      return new NextRequest(url, { ...init, headers } as never);
    },
    evict: async () => {
      await sessionStore.evict(state.id);
    },
  };
}

/**
 * Convenience: wire `beforeEach` and `afterEach` for a test file in one
 * call. Returns an accessor for the current `RouteTestContext`.
 */
export function routeTestLifecycle(): {
  context: () => RouteTestContext;
} {
  let context: RouteTestContext | null = null;
  beforeEach(async () => {
    context = await setupTestSession();
  });
  afterEach(() => {
    context?.evict();
    context = null;
  });
  return {
    context: () => {
      if (!context) throw new Error("setupTestSession() did not run");
      return context;
    },
  };
}

/**
 * Read the active test session, throwing if it is missing.
 */
export async function readTestSession(sessionId: string): Promise<SessionState> {
  const state = await sessionStore.get(sessionId);
  if (!state) {
    throw new Error(`Test session ${sessionId} is not in the store`);
  }
  return state;
}
