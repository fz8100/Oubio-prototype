import { z } from "zod";

/** Response schema for POST /api/oubio/session/start and reset. */
export const sessionStartResponseSchema = z.object({
  sessionId: z.string().min(1),
  expiresAt: z.string().min(1),
});

/** Response schema for GET /api/oubio/session. */
export const sessionStatusResponseSchema = z.object({
  active: z.boolean(),
  expiresAt: z.string().optional(),
});
