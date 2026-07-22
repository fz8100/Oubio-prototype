import { z } from "zod";
import { apiErrorSchema } from "@/lib/errors";

export class ApiError extends Error {
  public readonly code: string;
  public readonly recovery?: string;

  constructor(code: string, message: string, recovery?: string) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.recovery = recovery;
  }
}

const SESSION_START_URL = "/api/oubio/session/start";

/**
 * Perform a single request/parse cycle. Throws `ApiError` on any
 * transport, envelope, or schema failure.
 */
async function requestOnce<T>(
  url: string,
  dataSchema: z.ZodType<T, z.ZodTypeDef, unknown>,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(url, init);
  let payload: unknown;

  try {
    payload = await response.json();
  } catch {
    throw new ApiError(
      "INVALID_RESPONSE",
      "The server returned an unreadable response. Please try again.",
    );
  }

  const envelope = z.object({ ok: z.boolean() }).passthrough().safeParse(payload);
  if (!envelope.success) {
    throw new ApiError(
      "INVALID_RESPONSE",
      "The server returned an unexpected response. Please try again.",
    );
  }

  if (!envelope.data.ok) {
    const failure = z
      .object({ ok: z.literal(false), error: apiErrorSchema })
      .strict()
      .safeParse(payload);
    if (!failure.success) {
      throw new ApiError(
        "INVALID_RESPONSE",
        "The server returned an unexpected response. Please try again.",
      );
    }
    throw new ApiError(
      failure.data.error.code,
      failure.data.error.message,
      failure.data.error.recovery,
    );
  }

  const successEnvelope = z
    .object({ ok: z.literal(true), data: z.unknown() })
    .strict()
    .safeParse(payload);
  if (!successEnvelope.success) {
    throw new ApiError(
      "INVALID_RESPONSE",
      "The server returned an unexpected response. Please try again.",
    );
  }
  const data = dataSchema.safeParse(successEnvelope.data.data);
  if (!data.success) {
    throw new ApiError(
      "INVALID_RESPONSE",
      "The server returned an unexpected response. Please try again.",
    );
  }
  return data.data;
}

/**
 * Client entry point for all API calls.
 *
 * Self-heals a missing/stale session: the Edge middleware only checks
 * the cookie's embedded expiry, so a cookie that looks valid but points
 * to a session the server no longer holds (expired, evicted, or created
 * before a deploy) reaches the handler and comes back as `NO_SESSION`.
 * When that happens we transparently start a fresh session — which
 * overwrites the stale cookie — and retry the original request once.
 * This turns a hard dead-end ("No active session") into an invisible
 * recovery for the user.
 */
export async function apiRequest<T>(
  url: string,
  dataSchema: z.ZodType<T, z.ZodTypeDef, unknown>,
  init?: RequestInit,
): Promise<T> {
  try {
    return await requestOnce(url, dataSchema, init);
  } catch (error) {
    const isRecoverable =
      error instanceof ApiError &&
      error.code === "NO_SESSION" &&
      url !== SESSION_START_URL;

    if (!isRecoverable) throw error;

    // Start a fresh session (sets a new valid cookie), then retry once.
    const started = await fetch(SESSION_START_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    }).catch(() => null);

    if (!started || !started.ok) throw error;

    return await requestOnce(url, dataSchema, init);
  }
}

export function apiGet<T>(
  url: string,
  dataSchema: z.ZodType<T, z.ZodTypeDef, unknown>,
): Promise<T> {
  return apiRequest(url, dataSchema);
}
