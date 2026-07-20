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

export async function apiRequest<T>(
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

export function apiGet<T>(
  url: string,
  dataSchema: z.ZodType<T, z.ZodTypeDef, unknown>,
): Promise<T> {
  return apiRequest(url, dataSchema);
}
