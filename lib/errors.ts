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
  | "NO_SESSION"
  | "STALE_SESSION"
  | "UNDO_COMPLETED"
  | "RECORD_DELETED"
  | "MISSING_ACCOUNT_RELATION"
  | "MALFORMED_SNAPSHOT"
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
  NO_SESSION: 401,
  STALE_SESSION: 410,
  UNDO_COMPLETED: 409,
  RECORD_DELETED: 410,
  MISSING_ACCOUNT_RELATION: 422,
  MALFORMED_SNAPSHOT: 422,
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
    case "NO_SESSION":
      return "No active session. Please start a demo from the home page.";
    case "STALE_SESSION":
      return t("errors.staleSession");
    case "UNDO_COMPLETED":
      return t("errors.undoCompleted");
    case "RECORD_DELETED":
      return t("errors.recordDeleted");
    case "MISSING_ACCOUNT_RELATION":
      return t("errors.missingAccountRelation");
    case "MALFORMED_SNAPSHOT":
      return t("errors.malformedSnapshot");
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

export function staleSession(internalMessage: string): AppError {
  return new AppError("STALE_SESSION", internalMessage);
}

export function undoCompleted(internalMessage: string): AppError {
  return new AppError("UNDO_COMPLETED", internalMessage);
}

export function recordDeleted(internalMessage: string): AppError {
  return new AppError("RECORD_DELETED", internalMessage);
}

export function missingAccountRelation(internalMessage: string): AppError {
  return new AppError("MISSING_ACCOUNT_RELATION", internalMessage);
}

export function malformedSnapshot(internalMessage: string): AppError {
  return new AppError("MALFORMED_SNAPSHOT", internalMessage);
}
