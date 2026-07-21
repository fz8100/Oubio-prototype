import { SessionStore } from "@/lib/session/store";
import type { SessionState } from "@/lib/session/types";

export { SessionStore } from "@/lib/session/store";
export { buildSessionState } from "@/lib/session/seed";
export {
  SESSION_IDLE_MS,
  SESSION_MAX_AGE_SECONDS,
  isSessionExpired,
} from "@/lib/session/types";
export type { SessionState } from "@/lib/session/types";

/** Singleton session store shared across the server process. */
export const sessionStore = new SessionStore();

/** Look up a session by id. Returns undefined if the id is unknown or the session is expired. */
export async function getSession(sessionId: string): Promise<SessionState | undefined> {
  return sessionStore.get(sessionId);
}

/**
 * Look up a session by id, throwing if it is unknown.
 * Use this in server code paths that require an active session.
 */
export async function requireSession(sessionId: string): Promise<SessionState> {
  const state = await sessionStore.get(sessionId);
  if (!state) {
    throw new Error(`Session not found for id ${sessionId}`);
  }
  return state;
}
