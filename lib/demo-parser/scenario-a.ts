import type { PlannerResult } from "@/lib/planner/schema";

export function tryParseScenarioA(
  _input: string,
  normalized: string,
): PlannerResult | null {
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
  return null;
}
