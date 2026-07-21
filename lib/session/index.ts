import { SessionStore } from "@/lib/session/store";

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
