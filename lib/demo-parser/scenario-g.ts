import type { PlannerResult } from "@/lib/planner/schema";
import { INVOICE_NUMBER_PATTERN, normalizeInvoiceNumber } from "./_shared";

export function tryParseScenarioG(
  input: string,
  normalized: string,
): PlannerResult | null {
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
  return null;
}
