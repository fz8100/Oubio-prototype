import type { PlannerResult } from "@/lib/planner/schema";
import { extractThresholdCents } from "./_shared";

export function tryParseScenarioB(
  _input: string,
  normalized: string,
): PlannerResult | null {
  // Match: show (me|me the|the)? overdue invoices above $X
  if (/\bshow\b.{0,30}overdue\s+invoices?\b.{0,20}\babove\b/i.test(normalized)) {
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

  // Match: show (me|me the|the)? overdue invoices
  // Match: overdue invoices
  // Match: list (all)? overdue invoices
  // Match: what are (the)? overdue invoices?
  if (
    /\bshow\b.{0,20}overdue\s+invoices?\b/i.test(normalized) ||
    normalized === "overdue invoices" ||
    /\blist\b.{0,20}overdue\s+invoices?\b/i.test(normalized) ||
    /\bwhat\b.{0,20}overdue\s+invoices?\b/i.test(normalized)
  ) {
    return {
      intent: "QUERY_INVOICES",
      operation: "list_invoices",
      arguments: { status: "Overdue" },
      presentationKey: "invoice_list",
      humanReadable: "Show overdue invoices",
    };
  }

  return null;
}
