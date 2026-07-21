import type { CounterRepo } from "@/lib/data-source/types";
import type { SessionState } from "@/lib/session/types";

const INVOICE_NUMBER_REGEX = /INV-\d{4}-(\d+)/;

/**
 * Parse the trailing integer from an `INV-2026-10xx` invoice number.
 * Returns 0 when the number does not match the expected shape.
 */
function parseInvoiceNumberSuffix(invoiceNumber: string): number {
  const match = invoiceNumber.match(INVOICE_NUMBER_REGEX);
  return match ? Number(match[1]) : 0;
}

/**
 * In-memory CounterRepo implementation backed by a SessionState.
 *
 * The counter value is stored on the SessionState itself (under a
 * reserved key) so that `wipe()` — which replaces the state maps —
 * also resets the counter automatically.
 */
export class SessionCounterRepo implements CounterRepo {
  private readonly state: SessionState & { __counterNext?: number };

  constructor(state: SessionState) {
    this.state = state as SessionState & { __counterNext?: number };
    if (this.state.__counterNext === undefined) {
      this.state.__counterNext = deriveInitialCounter(state);
    }
  }

  async getNext(): Promise<number> {
    const current = this.state.__counterNext ?? deriveInitialCounter(this.state);
    const next = current + 1;
    this.state.__counterNext = next;
    return next;
  }

  async reset(): Promise<void> {
    this.state.__counterNext = 0;
  }
}

function deriveInitialCounter(state: SessionState): number {
  let maxSuffix = 0;
  for (const inv of state.invoices.values()) {
    const suffix = parseInvoiceNumberSuffix(inv.invoiceNumber);
    if (suffix > maxSuffix) maxSuffix = suffix;
  }
  return maxSuffix;
}
