import { z } from "zod";
import { t } from "@/locales";

export type ApiResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string; recovery?: string } };

export const apiErrorSchema = z
  .object({
    code: z.string().min(1),
    message: z.string().min(1),
    recovery: z.string().min(1).optional(),
  })
  .strict();

export function apiResponseSchema<DataSchema extends z.ZodTypeAny>(
  dataSchema: DataSchema,
) {
  return z.discriminatedUnion("ok", [
    z.object({ ok: z.literal(true), data: dataSchema }).strict(),
    z.object({ ok: z.literal(false), error: apiErrorSchema }).strict(),
  ]);
}

export type ErrorCode =
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "AMBIGUOUS"
  | "CONFLICT"
  | "EXPIRED"
  | "ALREADY_USED"
  | "UNSUPPORTED"
  | "PLANNER_INVALID"
  | "INVOICE_NUMBER_COLLISION"
  | "INTERNAL_ERROR";

const HTTP_STATUS_BY_CODE: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  NOT_FOUND: 404,
  AMBIGUOUS: 409,
  CONFLICT: 409,
  EXPIRED: 410,
  ALREADY_USED: 409,
  UNSUPPORTED: 422,
  PLANNER_INVALID: 422,
  INVOICE_NUMBER_COLLISION: 409,
  INTERNAL_ERROR: 500,
};

function safeMessage(code: ErrorCode): string {
  switch (code) {
    case "VALIDATION_ERROR":
      return t("errors.validationError");
    case "NOT_FOUND":
      return t("errors.notFound");
    case "AMBIGUOUS":
      return t("errors.ambiguous");
    case "CONFLICT":
      return t("errors.conflict");
    case "EXPIRED":
      return t("errors.expired");
    case "ALREADY_USED":
      return t("errors.alreadyUsed");
    case "UNSUPPORTED":
      return t("errors.unsupported");
    case "PLANNER_INVALID":
      return t("errors.plannerInvalid");
    case "INVOICE_NUMBER_COLLISION":
      return t("errors.createInvoiceNumberCollision");
    case "INTERNAL_ERROR":
      return t("errors.internalError");
  }
}

export class AppError extends Error {
  public readonly httpStatus: number;

  constructor(
    public readonly code: ErrorCode,
    internalMessage: string,
    public readonly recovery?: string,
  ) {
    super(internalMessage);
    this.name = "AppError";
    this.httpStatus = HTTP_STATUS_BY_CODE[code];
  }
}

export interface HttpErrorResult {
  status: number;
  body: ApiResponse<never>;
}

export function toHttpError(error: unknown): HttpErrorResult {
  const appError =
    error instanceof AppError ? error : new AppError("INTERNAL_ERROR", "Unknown error");
  const recovery = appError.recovery;
  return {
    status: appError.httpStatus,
    body: {
      ok: false,
      error: {
        code: appError.code,
        message: safeMessage(appError.code),
        ...(recovery ? { recovery } : {}),
      },
    },
  };
}

export function ok<T>(data: T): ApiResponse<T> {
  return { ok: true, data };
}

export function notFound(entity: string): AppError {
  return new AppError("NOT_FOUND", `${entity} not found`);
}

export function conflict(internalMessage: string): AppError {
  return new AppError("CONFLICT", internalMessage);
}

export function validationError(internalMessage: string): AppError {
  return new AppError("VALIDATION_ERROR", internalMessage);
}

export function ambiguous(internalMessage: string): AppError {
  return new AppError("AMBIGUOUS", internalMessage);
}
