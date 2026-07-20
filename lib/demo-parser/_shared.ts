import type { PlannerResult } from "@/lib/planner/schema";
import { parseCents } from "@/lib/money";
import { getAppNow } from "@/lib/dates";
import { dateOnlySchema } from "@/lib/date-only";

export class PlannerInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PlannerInputError";
  }
}

export const UNKNOWN_RESULT: PlannerResult = {
  intent: "UNKNOWN",
  operation: "none",
  arguments: {},
  presentationKey: "unsupported",
  humanReadable: "The request could not be understood.",
};

/**
 * Normalize input for matching: trim, collapse whitespace, lowercase.
 */
export function normalize(input: string): string {
  return input.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Parse `$X,XXX` or `$XXXX` to integer cents. Returns null if no currency found.
 */
export function extractThresholdCents(input: string): number {
  const match = input.match(/\babove\s+(.+?)\s*[.!?]*$/i);
  const token = match?.[1]?.trim();
  const cents = token ? parseCents(token) : null;
  if (cents === null || cents <= 0) {
    throw new PlannerInputError(
      "Enter a valid positive dollar threshold, for example $5,000.",
    );
  }
  return cents;
}

const MONTH_LOOKUP: Record<string, number> = {
  january: 0,
  jan: 0,
  february: 1,
  feb: 1,
  march: 2,
  mar: 2,
  april: 3,
  apr: 3,
  may: 4,
  june: 5,
  jun: 5,
  july: 6,
  jul: 6,
  august: 7,
  aug: 7,
  september: 8,
  sept: 8,
  sep: 8,
  october: 9,
  oct: 9,
  november: 10,
  nov: 10,
  december: 11,
  dec: 11,
};

export function resolveCreateInvoiceDueDate(token: string): string {
  const trimmed = token.trim().replace(/[.,!?]+$/g, "");
  const parsed = dateOnlySchema.safeParse(trimmed);
  if (parsed.success) return parsed.data;

  const namedMatch = /^([a-z]+)\s+(\d{1,2})(?:,?\s+(\d{4}))?$/i.exec(trimmed);
  if (namedMatch) {
    const monthName = namedMatch[1]?.toLowerCase() ?? "";
    const day = Number(namedMatch[2]);
    const month = MONTH_LOOKUP[monthName];
    const year = namedMatch[3] ? Number(namedMatch[3]) : getAppNow().getUTCFullYear();
    if (month === undefined) {
      throw new PlannerInputError(
        "Enter a recognizable due date, for example August 15 or 2026-08-15.",
      );
    }
    const candidate = new Date(Date.UTC(year, month, day));
    if (
      candidate.getUTCFullYear() !== year ||
      candidate.getUTCMonth() !== month ||
      candidate.getUTCDate() !== day
    ) {
      throw new PlannerInputError("Enter a valid calendar date for the due date.");
    }
    return `${year.toString().padStart(4, "0")}-${(month + 1)
      .toString()
      .padStart(2, "0")}-${day.toString().padStart(2, "0")}`;
  }

  throw new PlannerInputError(
    "Enter a recognizable due date, for example August 15 or 2026-08-15.",
  );
}

export function extractCreateAmountCents(input: string): number {
  const match = input.match(/\bfor\s+(\$?[\d,]+(?:\.\d{1,2})?)/i);
  const token = match?.[1];
  if (!token) {
    throw new PlannerInputError("Include the invoice amount, for example for $8,500.");
  }
  const cents = parseCents(token);
  if (cents === null || cents <= 0) {
    throw new PlannerInputError(
      "Enter a valid positive dollar amount, for example $8,500.",
    );
  }
  return cents;
}

export function extractCreateAccountName(input: string): string {
  const withAmount = input.match(
    /\bcreate\s+(?:an?\s+)?invoice\s+for\s+(.+?)\s+for\s+\$?[\d,]+/i,
  );
  if (withAmount?.[1]) {
    const candidate = withAmount[1].trim();
    if (candidate.length > 0) return candidate;
  }
  const dueClause = input.match(/\bcreate\s+(?:an?\s+)?invoice\s+for\s+(.+?)\s+due\b/i);
  const candidate = dueClause?.[1]?.trim() ?? "";
  if (candidate.length > 0 && !/^\$?[\d,]+(?:\.\d{1,2})?$/.test(candidate)) {
    return candidate;
  }
  throw new PlannerInputError(
    "Name the account, for example 'Create an invoice for Northstar Labs for $8,500'.",
  );
}

export function extractCreateDueToken(input: string): string {
  const withFor = input.match(/\bdue\s+(.+?)\s+for\s+/i);
  if (withFor?.[1]) return withFor[1].trim();
  const trailing = input.match(/\bdue\s+([A-Za-z0-9 ,\-]+?)\s*[.!?]*$/i);
  if (trailing?.[1]) return trailing[1].trim();
  throw new PlannerInputError(
    "Include the due date, for example 'due August 15' or 'due 2026-08-15'.",
  );
}

export function extractCreateDescription(input: string): string {
  const after = input.match(/\bdue\s+.+?\s+for\s+(.+?)\s*[.!?]*$/i);
  const description = after?.[1]?.trim() ?? "";
  if (description.length === 0) {
    throw new PlannerInputError(
      "Describe the work briefly, for example 'for onboarding support'.",
    );
  }
  return description.replace(/[.!?]+$/g, "").trim();
}

export const INVOICE_NUMBER_PATTERN = /INV-(\d{4})-(\d+)/i;

export function normalizeInvoiceNumber(token: string): string {
  const trimmed = token.trim().toUpperCase();
  const match = INVOICE_NUMBER_PATTERN.exec(trimmed);
  if (!match) {
    throw new PlannerInputError(
      "Use the exact invoice number, for example INV-2026-1047.",
    );
  }
  const year = match[1] ?? "";
  const suffix = match[2] ?? "";
  const padded = suffix.padStart(4, "0");
  return `INV-${year}-${padded}`;
}

export const UPDATE_INVOICE_STATUS_KEYWORDS: Record<
  string,
  "Paid" | "Pending" | "Overdue" | "Draft"
> = {
  paid: "Paid",
  pending: "Pending",
  overdue: "Overdue",
  draft: "Draft",
};
