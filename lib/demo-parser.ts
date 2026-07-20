import type { PlannerResult } from "@/lib/planner/schema";
import {
  PlannerInputError,
  UNKNOWN_RESULT,
  normalize,
  INVOICE_NUMBER_PATTERN,
  normalizeInvoiceNumber,
} from "@/lib/demo-parser/_shared";
import { tryParseScenarioA } from "@/lib/demo-parser/scenario-a";
import { tryParseScenarioB } from "@/lib/demo-parser/scenario-b";
import { tryParseScenarioC } from "@/lib/demo-parser/scenario-c";
import { tryParseScenarioD } from "@/lib/demo-parser/scenario-d";
import { tryParseScenarioE } from "@/lib/demo-parser/scenario-e";
import { tryParseScenarioF } from "@/lib/demo-parser/scenario-f";
import { tryParseScenarioG } from "@/lib/demo-parser/scenario-g";

export { PlannerInputError };

export function parseDemoCommand(input: string): PlannerResult {
  const normalized = normalize(input);
  let result: PlannerResult | null;

  // Scenario A: pending invoice query
  result = tryParseScenarioA(input, normalized);
  if (result) return result;

  // Scenario B: overdue above threshold
  result = tryParseScenarioB(input, normalized);
  if (result) return result;

  // Scenario C: compare this month
  result = tryParseScenarioC(input, normalized);
  if (result) return result;

  // Scenario G: delete invoice (must be before update/update pattern)
  result = tryParseScenarioG(input, normalized);
  if (result) return result;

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
    let name = "";
    const afterMatch = normalized.match(/account\s+(?:for\s+)?(.+?)(?:\?|$|\.)/i);
    if (afterMatch?.[1] && afterMatch[1].trim().length > 0) {
      name = afterMatch[1].trim();
    } else {
      const beforeMatch = normalized.match(
        /(?:tell|show|explain|summarize)\s+(?:me\s+)?(?:about\s+)?(.+?)\s+account\s*$/i,
      );
      if (beforeMatch?.[1]) {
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
  result = tryParseScenarioE(input, normalized);
  if (result) return result;

  // Scenario D: create invoice
  result = tryParseScenarioD(input, normalized);
  if (result) return result;

  // Scenario F: undo last action
  result = tryParseScenarioF(input, normalized);
  if (result) return result;

  return UNKNOWN_RESULT;
}
