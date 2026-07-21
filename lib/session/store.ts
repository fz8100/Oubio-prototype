import { getAppNow } from "@/lib/dates";
import { isTestEnv } from "@/lib/env";
import { buildSessionState } from "@/lib/session/seed";
import {
  isSessionExpired,
  SESSION_IDLE_MS,
  type SessionState,
} from "@/lib/session/types";

const GLOBAL_STORE_KEY = "__oubioSessionStore__" as const;
const GLOBAL_TIMER_KEY = "__oubioSessionCleanupTimer__" as const;

function getGlobalMap(): Map<string, SessionState> {
  const g = globalThis as Record<string, unknown>;
  let store = g[GLOBAL_STORE_KEY];
  if (!store || !(store instanceof Map)) {
    store = new Map<string, SessionState>();
    g[GLOBAL_STORE_KEY] = store;
  }
  return store as Map<string, SessionState>;
}

/**
 * In-memory session store that survives Next.js HMR via globalThis.
 *
 * Every public method is synchronous (operations are in-memory only).
 * The periodic cleanup timer is installed once per process on first construction.
 */
export class SessionStore {
  private readonly store: Map<string, SessionState>;

  constructor() {
    this.store = getGlobalMap();
    this.installCleanupTimer();
  }

  // ── Lifecycle ──────────────────────────────────────────────

  /** Create a new session, store it, and return it. */
  create(): SessionState {
    const state = buildSessionState();
    this.store.set(state.id, state);
    return state;
  }

  /** Retrieve a session by id. Does NOT bump lastActivityAt. */
  get(sessionId: string): SessionState | undefined {
    return this.store.get(sessionId);
  }

  /**
   * Update `lastActivityAt` and `expiresAt` for sliding expiration.
   * Called by `withSession` on every authenticated request.
   */
  touch(sessionId: string, now: Date): void {
    const state = this.store.get(sessionId);
    if (!state) return;
    state.lastActivityAt = now.toISOString();
    state.expiresAt = new Date(now.getTime() + SESSION_IDLE_MS).toISOString();
  }

  /**
   * Re-seed the session in-place, keeping the same session id.
   * The `createdAt` timestamp is preserved; all maps are replaced.
   * Returns the new state, or `undefined` if the id is unknown.
   */
  resetSession(sessionId: string): SessionState | undefined {
    const old = this.store.get(sessionId);
    if (!old) return undefined;

    const now = getAppNow();
    const fresh = buildSessionState(now);

    // Preserve the original session id and creation time
    const newState: SessionState = {
      ...fresh,
      id: old.id,
      createdAt: old.createdAt,
    };

    this.store.set(sessionId, newState);
    return newState;
  }

  /** Remove a session. Returns true if the session existed. */
  evict(sessionId: string): boolean {
    return this.store.delete(sessionId);
  }

  /** Evict all sessions whose `expiresAt` is older than `now`. Returns the count evicted. */
  evictIdle(now: Date): number {
    let count = 0;
    for (const [id, state] of this.store) {
      if (isSessionExpired(state, now)) {
        this.store.delete(id);
        count++;
      }
    }
    return count;
  }

  /** Remove every session from the store (used by Playwright reset). */
  evictAll(): void {
    this.store.clear();
  }

  /** Number of active sessions. */
  size(): number {
    return this.store.size;
  }

  // ── Cleanup timer ──────────────────────────────────────────

  private installCleanupTimer(): void {
    // Avoid duplicate timers across HMR
    const g = globalThis as Record<string, unknown>;
    if (g[GLOBAL_TIMER_KEY] !== undefined) return;

    // Only install in non-test environments
    if (isTestEnv()) return;

    const timerId = setInterval(() => {
      this.evictIdle(getAppNow());
    }, 60_000);

    g[GLOBAL_TIMER_KEY] = timerId;

    // Allow graceful shutdown
    process.on("beforeExit", () => {
      clearInterval(timerId);
    });
  }
}
