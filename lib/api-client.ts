import type { ApiResponse } from "@/lib/errors";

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

export async function apiGet<T>(url: string): Promise<T> {
  const res = await fetch(url);
  const json: ApiResponse<T> = await res.json();

  if (!json.ok) {
    throw new ApiError(json.error.code, json.error.message, json.error.recovery);
  }

  return json.data;
}
