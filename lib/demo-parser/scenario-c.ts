import type { PlannerResult } from "@/lib/planner/schema";

export function tryParseScenarioC(
  _input: string,
  normalized: string,
): PlannerResult | null {
  if (normalized.includes("compare paid and overdue")) {
    return {
      intent: "COMPARE_INVOICES",
      operation: "compare_invoice_statuses",
      arguments: { statuses: ["Paid", "Overdue"] },
      presentationKey: "invoice_comparison",
      humanReadable: "Compare paid and overdue invoices",
    };
  }
  return null;
}
