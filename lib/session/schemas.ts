import { z } from "zod";

/** Response schema for POST /api/oubio/session/start, /reset, and /end. */
export const sessionLifecycleResponseSchema = z.object({
  sessionId: z.string().min(1),
  expiresAt: z.string().min(1),
});

/**
 * Backwards-compatible alias for the original `start` schema name.
 * Prefer `sessionLifecycleResponseSchema` in new code.
 */
export const sessionStartResponseSchema = sessionLifecycleResponseSchema;

/** Response schema for GET /api/oubio/session. */
export const sessionStatusResponseSchema = z.object({
  active: z.boolean(),
  expiresAt: z.string().optional(),
});
