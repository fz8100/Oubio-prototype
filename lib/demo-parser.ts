import type { PlannerResult } from "@/lib/planner/schema";

/**
 * Normalize input for matching: trim, collapse whitespace, lowercase.
 */
function normalize(input: string): string {
  return input.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Parse `$X,XXX` or `$XXXX` to integer cents. Returns null if no currency found.
 */
function extractCents(input: string): number | null {
  const match = input.match(/\$?([\d,]+)/);
  if (!match) return null;
  return Math.round(Number(match[1]!.replace(/,/g, "")) * 100);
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
    const cents = extractCents(normalized);
    return {
      intent: "QUERY_INVOICES",
      operation: "list_invoices",
      arguments: {
        status: "Overdue",
        minimumAmountCents: cents ?? 500000,
      },
      presentationKey: "invoice_list",
      humanReadable: "Show overdue invoices above threshold",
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

  // No match
  return {
    intent: "UNKNOWN",
    operation: "none",
    arguments: {},
    presentationKey: "unsupported",
    humanReadable: "The request could not be understood.",
  };
}
