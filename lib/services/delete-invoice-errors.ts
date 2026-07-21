import { getAppNow } from "@/lib/dates";
import { AppError } from "@/lib/errors";

export const PENDING_ACTION_EXPIRY_MINUTES = 5;

export class DeletePendingExpiredError extends AppError {
  constructor() {
    super("EXPIRED", "The confirmation has expired.");
  }
}

export class DeletePendingAlreadyUsedError extends AppError {
  constructor() {
    super("ALREADY_USED", "This confirmation has already been used.");
  }
}

export class DeletePendingCancelledError extends AppError {
  constructor() {
    super("CONFLICT", "This confirmation has been cancelled.");
  }
}

export class DeletePendingHashMismatchError extends AppError {
  constructor() {
    super("CONFLICT", "The confirmation payload does not match the pending action.");
  }
}

export class DeletePendingVersionChangedError extends AppError {
  constructor() {
    super("CONFLICT", "Record changed");
  }
}

export class DeleteTargetNotFoundError extends AppError {
  constructor() {
    super("NOT_FOUND", "The invoice to delete was not found.");
  }
}

export interface PendingActionLike {
  id: string;
  status: string;
  expiresAt: string;
  payloadHash: string;
  resolvedPayload: string;
  expectedVersion: number;
}

export function pendingActionExpiryDate(now: Date = getAppNow()): Date {
  return new Date(now.getTime() + PENDING_ACTION_EXPIRY_MINUTES * 60 * 1000);
}

export function formatDueAtForReceipt(date: string | Date): string {
  const value = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(value);
}
