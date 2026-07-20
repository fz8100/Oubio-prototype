import type { PlannerResult } from "@/lib/planner/schema";

export function tryParseScenarioA(
  _input: string,
  normalized: string,
): PlannerResult | null {
  // Match: how many invoices are pending?
  // Match: show (me|me the|the)? pending invoices
  // Match: pending invoices
  // Match: what (are|is) (the|my)? pending invoices?
  // Match: list (all)? pending invoices
  if (
    normalized.includes("how many invoices are pending") ||
    /\bshow\b.{0,20}\bpending\s+invoices?\b/i.test(normalized) ||
    normalized === "pending invoices" ||
    /\blist\b.{0,20}\bpending\s+invoices?\b/i.test(normalized) ||
    /\bwhat\b.{0,20}\bpending\s+invoices?\b/i.test(normalized)
  ) {
    return {
      intent: "QUERY_INVOICES",
      operation: "list_invoices",
      arguments: { status: "Pending" },
      presentationKey: "invoice_status_summary",
      humanReadable: "Show pending invoices",
    };
  }
  return null;
}
