/* eslint-disable max-lines */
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

const UNKNOWN_RESULT: PlannerResult = {
  intent: "UNKNOWN",
  operation: "none",
  arguments: {},
  presentationKey: "unsupported",
  humanReadable: "The request could not be understood.",
};

/**
 * Normalize input for matching: trim, collapse whitespace, lowercase.
 */
function normalize(input: string): string {
  return input.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Parse `$X,XXX` or `$XXXX` to integer cents. Returns null if no currency found.
 */
function extractThresholdCents(input: string): number {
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

/**
 * Resolve a relative due-date token such as "August 15" into a YYYY-MM-DD
 * string. Year is inferred from the fixed demo time when no year is given.
 */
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

/**
 * Parse "for $X,XXX" or "for $XXX" into positive integer cents.
 */
function extractCreateAmountCents(input: string): number {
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

/**
 * Extract the account name (e.g. "Northstar Labs") between the leading
 * "Create an invoice for" prefix and the "for $X" amount token. If the
 * amount is absent, fall back to the same name before "due X" but only
 * when the captured text is not itself a money token.
 */
function extractCreateAccountName(input: string): string {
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

function extractCreateDueToken(input: string): string {
  const withFor = input.match(/\bdue\s+(.+?)\s+for\s+/i);
  if (withFor?.[1]) return withFor[1].trim();
  const trailing = input.match(/\bdue\s+([A-Za-z0-9 ,\-]+?)\s*[.!?]*$/i);
  if (trailing?.[1]) return trailing[1].trim();
  throw new PlannerInputError(
    "Include the due date, for example 'due August 15' or 'due 2026-08-15'.",
  );
}

function extractCreateDescription(input: string): string {
  const after = input.match(/\bdue\s+.+?\s+for\s+(.+?)\s*[.!?]*$/i);
  const description = after?.[1]?.trim() ?? "";
  if (description.length === 0) {
    throw new PlannerInputError(
      "Describe the work briefly, for example 'for onboarding support'.",
    );
  }
  return description.replace(/[.!?]+$/g, "").trim();
}

function tryParseCreateInvoice(input: string): PlannerResult | null {
  if (!/\bcreate\s+(?:an?\s+)?invoice\b/i.test(input)) return null;
  if (/\b(inv-\d{4}-\d+)\b/i.test(input) && !/\bfor\b/i.test(input)) return null;

  const accountName = extractCreateAccountName(input);
  const amountCents = extractCreateAmountCents(input);
  const dueAtToken = extractCreateDueToken(input);
  const dueAt = resolveCreateInvoiceDueDate(dueAtToken);
  const description = extractCreateDescription(input);

  return {
    intent: "CREATE_INVOICE_FORM",
    operation: "prepare_invoice_create",
    arguments: {
      accountName,
      amountCents,
      dueAt,
      description,
    },
    presentationKey: "invoice_create_form",
    humanReadable: input.trim(),
  };
}

const INVOICE_NUMBER_PATTERN = /INV-(\d{4})-(\d+)/i;

function normalizeInvoiceNumber(token: string): string {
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

const UPDATE_INVOICE_STATUS_KEYWORDS: Record<
  string,
  "Paid" | "Pending" | "Overdue" | "Draft"
> = {
  paid: "Paid",
  pending: "Pending",
  overdue: "Overdue",
  draft: "Draft",
};

function tryParseUpdateInvoiceStatus(input: string): PlannerResult | null {
  const numberMatch = INVOICE_NUMBER_PATTERN.exec(input);
  if (!numberMatch) {
    throw new PlannerInputError(
      "Use the exact invoice number, for example INV-2026-1047.",
    );
  }

  const keywordMatch = input.match(/\bas\s+([a-z]+)\b/i);
  if (!keywordMatch) return null;
  const keyword = keywordMatch[1]?.toLowerCase() ?? "";
  const status = UPDATE_INVOICE_STATUS_KEYWORDS[keyword];
  if (!status) {
    throw new PlannerInputError(
      "Use a supported status, for example 'mark invoice INV-2026-1047 as paid'.",
    );
  }

  const invoiceNumber = normalizeInvoiceNumber(numberMatch[0]);

  return {
    intent: "UPDATE_INVOICE",
    operation: "update_invoice",
    arguments: {
      invoiceNumber,
      changes: { status },
    },
    presentationKey: "invoice_action_receipt",
    humanReadable: input.trim(),
  };
}

/**
 * Deterministic parser for demo commands in DEMO_MODE.
 * Returns a PlannerResult or null to fall through to LLM/unsupported.
 */
export function parseDemoCommand(input: string): PlannerResult {
  const normalized = normalize(input);

  // Scenario A: pending invoice query
  if (
    normalized.includes("how many invoices are pending") ||
    normalized === "show pending invoices" ||
    normalized === "pending invoices"
  ) {
    return {
      intent: "QUERY_INVOICES",
      operation: "list_invoices",
      arguments: { status: "Pending" },
      presentationKey: "invoice_status_summary",
      humanReadable: "Show pending invoices",
    };
  }

  // Scenario B: overdue above threshold
  if (normalized.startsWith("show overdue invoices") && normalized.includes("above")) {
    const cents = extractThresholdCents(normalized);
    return {
      intent: "QUERY_INVOICES",
      operation: "list_invoices",
      arguments: {
        status: "Overdue",
        minimumAmountCents: cents,
      },
      presentationKey: "invoice_list",
      humanReadable: "Show overdue invoices above threshold",
    };
  }

  if (normalized === "show overdue invoices" || normalized === "overdue invoices") {
    return {
      intent: "QUERY_INVOICES",
      operation: "list_invoices",
      arguments: { status: "Overdue" },
      presentationKey: "invoice_list",
      humanReadable: "Show overdue invoices",
    };
  }

  // Scenario C: compare this month
  if (normalized.includes("compare paid and overdue")) {
    return {
      intent: "COMPARE_INVOICES",
      operation: "compare_invoice_statuses",
      arguments: { statuses: ["Paid", "Overdue"] },
      presentationKey: "invoice_comparison",
      humanReadable: "Compare paid and overdue invoices",
    };
  }

  // Scenario G: delete invoice (must be before update pattern)
  if (/\bdelete\s+(invoice\s+)?inv-\d{4}-\d+/i.test(normalized)) {
    const numberMatch = INVOICE_NUMBER_PATTERN.exec(normalized);
    if (numberMatch) {
      return {
        intent: "DELETE_INVOICE",
        operation: "prepare_invoice_delete",
        arguments: { invoiceNumber: normalizeInvoiceNumber(numberMatch[0]) },
        presentationKey: "invoice_delete_confirmation",
        humanReadable: input.trim(),
      };
    }
  }

  // Scenario I: INSPECT invoice (show/explain/tell me about invoice)
  if (
    /\b(?:show|explain|tell|what|display|view|get|look at|summarize)\b.*\b(inv-\d{4}-\d+|invoice\s+inv-\d{4}-\d+)\b/i.test(
      normalized,
    )
  ) {
    const numberMatch = INVOICE_NUMBER_PATTERN.exec(normalized);
    if (numberMatch) {
      const isSummary = /\bexplain\b|\bsummary\b|\bsummarize\b/i.test(normalized);
      return {
        intent: "INSPECT",
        operation: "inspect_entity",
        arguments: {
          entityType: "invoice",
          entityRef: normalizeInvoiceNumber(numberMatch[0]),
          presentation: isSummary ? "summary" : "detail",
        },
        presentationKey: "invoice_detail",
        humanReadable: input.trim(),
      };
    }
  }

  // Scenario I: INSPECT account via "the invoice(s) for [NAME]"
  // Example: "Explain me the invoice for Summit Freight account"
  // The "invoice" here is the user's billing-related phrasing, not a
  // specific invoice number; the actual target is the account.
  const invoiceForAccountMatch = normalized.match(
    /\b(?:show|explain|tell|display|view|get|list|find|see)\b.*?\b(?:invoice|invoices)\b\s+for\s+(.+?)(?:\s+account)?\s*$/i,
  );
  if (invoiceForAccountMatch?.[1]) {
    const name = invoiceForAccountMatch[1].trim();
    if (name.length > 0 && name.length < 80) {
      return {
        intent: "INSPECT",
        operation: "inspect_entity",
        arguments: {
          entityType: "account",
          entityRef: name,
          presentation: "summary",
        },
        presentationKey: "account_summary",
        humanReadable: input.trim(),
      };
    }
  }

  // Scenario I: INSPECT account (show/explain/tell me about account)
  if (/\b(?:show|explain|tell|summarize)\b.+\baccount\b/i.test(normalized)) {
    // Try to extract account name: text after "account for" OR before "account" at end
    let name = "";
    const afterMatch = normalized.match(/account\s+(?:for\s+)?(.+?)(?:\?|$|\.)/i);
    if (afterMatch?.[1] && afterMatch[1].trim().length > 0) {
      name = afterMatch[1].trim();
    } else {
      // "account" is at the end — extract what comes before it
      const beforeMatch = normalized.match(
        /(?:tell|show|explain|summarize)\s+(?:me\s+)?(?:about\s+)?(.+?)\s+account\s*$/i,
      );
      if (beforeMatch?.[1]) {
        // Strip a leading article so "the Summit Freight account" yields
        // "Summit Freight" rather than "the Summit Freight".
        name = beforeMatch[1]
          .trim()
          .replace(/^the\s+/i, "")
          .trim();
      }
    }
    if (name.length > 0 && name.length < 80) {
      return {
        intent: "INSPECT",
        operation: "inspect_entity",
        arguments: {
          entityType: "account",
          entityRef: name,
          presentation: "summary",
        },
        presentationKey: "account_summary",
        humanReadable: input.trim(),
      };
    }
  }

  // Scenario E: update invoice status (e.g. mark as paid)
  if (
    /\b(inv-\d{4}-\d+)\b/i.test(normalized) ||
    /\bmark\s+invoice\s+inv-/i.test(normalized) ||
    /\binvoice\s+inv-\d+/i.test(normalized)
  ) {
    if (!/\bas\s+([a-z]+)\b/i.test(normalized)) return UNKNOWN_RESULT;
    try {
      const parsed = tryParseUpdateInvoiceStatus(input);
      if (parsed) return parsed;
    } catch (error) {
      if (error instanceof PlannerInputError) throw error;
    }
  }

  // Scenario D: create invoice
  if (/\bcreate\s+(?:an?\s+)?invoice\b/i.test(normalized)) {
    try {
      const parsed = tryParseCreateInvoice(input);
      if (parsed) return parsed;
    } catch (error) {
      if (error instanceof PlannerInputError) throw error;
    }
  }

  // Scenario F/G/H: undo last action
  const undoMatch =
    /\bundo\s+(?:the\s+)?last\s+(?:invoice\s+)?(update|create|delete|action)\b/i.exec(
      normalized,
    );
  if (undoMatch) {
    const raw = undoMatch[1]?.toLowerCase();
    const actionTypeMap: Record<
      string,
      "UPDATE_INVOICE" | "CREATE_INVOICE" | "DELETE_INVOICE" | undefined
    > = {
      update: "UPDATE_INVOICE",
      create: "CREATE_INVOICE",
      delete: "DELETE_INVOICE",
    };
    return {
      intent: "UNDO",
      operation: "undo_last",
      arguments: { actionType: actionTypeMap[raw ?? ""] },
      presentationKey: "undo_result",
      humanReadable: input.trim(),
    };
  }

  // No match
  return {
    intent: "UNKNOWN",
    operation: "none",
    arguments: {},
    presentationKey: "unsupported",
    humanReadable: "The request could not be understood.",
  };
}
