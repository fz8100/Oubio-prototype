import type { PlannerResult } from "@/lib/planner/schema";
import {
  INVOICE_NUMBER_PATTERN,
  normalizeInvoiceNumber,
  UPDATE_INVOICE_STATUS_KEYWORDS,
  PlannerInputError,
} from "./_shared";

export function tryParseScenarioE(
  input: string,
  normalized: string,
): PlannerResult | null {
  if (
    /\b(inv-\d{4}-\d+)\b/i.test(normalized) ||
    /\bmark\s+invoice\s+inv-/i.test(normalized) ||
    /\binvoice\s+inv-\d+/i.test(normalized)
  ) {
    if (!/\bas\s+([a-z]+)\b/i.test(normalized)) return null;
    try {
      const parsed = tryParseUpdateInvoiceStatus(input);
      if (parsed) return parsed;
    } catch (error) {
      if (error instanceof PlannerInputError) throw error;
    }
  }
  return null;
}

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
