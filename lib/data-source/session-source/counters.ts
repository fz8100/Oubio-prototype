import type { CounterRepo } from "@/lib/data-source/types";
import type { SessionState } from "@/lib/session/types";

/**
 * In-memory CounterRepo implementation backed by a SessionState.
 *
 * The counter starts from a value that is derived from the highest
 * existing invoice number in the seed, so `getNext()` produces
 * invoice numbers that follow the seeded ones (e.g. INV-2026-1055+).
 */
export class SessionCounterRepo implements CounterRepo {
  private nextValue: number;

  constructor(state: SessionState) {
    // Derive initial counter from the highest existing invoice number
    let maxSuffix = 0;
    for (const inv of state.invoices.values()) {
      const match = inv.invoiceNumber.match(/INV-\d{4}-(\d+)/);
      if (match) {
        const suffix = Number(match[1]);
        if (suffix > maxSuffix) maxSuffix = suffix;
      }
    }
    this.nextValue = maxSuffix;
  }

  async getNext(): Promise<number> {
    this.nextValue += 1;
    return this.nextValue;
  }

  async reset(): Promise<void> {
    this.nextValue = 0;
  }
}
