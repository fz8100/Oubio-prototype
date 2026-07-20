import type { PlannerResult } from "@/lib/planner/schema";
import {
  extractCreateAmountCents,
  extractCreateAccountName,
  extractCreateDueToken,
  extractCreateDescription,
  resolveCreateInvoiceDueDate,
  PlannerInputError,
} from "./_shared";

export function tryParseScenarioD(
  input: string,
  normalized: string,
): PlannerResult | null {
  if (!/\bcreate\s+(?:an?\s+)?invoice\b/i.test(normalized)) return null;
  if (/\b(inv-\d{4}-\d+)\b/i.test(normalized) && !/\bfor\b/i.test(normalized))
    return null;

  try {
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
  } catch (error) {
    if (error instanceof PlannerInputError) throw error;
    return null;
  }
}
