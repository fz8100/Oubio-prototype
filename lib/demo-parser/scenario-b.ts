import type { PlannerResult } from "@/lib/planner/schema";
import { extractThresholdCents } from "./_shared";

export function tryParseScenarioB(
  _input: string,
  normalized: string,
): PlannerResult | null {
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

  return null;
}
