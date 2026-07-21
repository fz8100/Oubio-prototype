import { getAppNow } from "@/lib/dates";
import { buildSessionState } from "@/lib/session/seed";
import type { SessionState } from "@/lib/session/types";
import type { DataSource } from "@/lib/data-source/types";
import { SessionAccountRepo } from "@/lib/data-source/session-source/accounts";
import { SessionInvoiceRepo } from "@/lib/data-source/session-source/invoices";
import { SessionActionLogRepo } from "@/lib/data-source/session-source/action-logs";
import { SessionPendingActionRepo } from "@/lib/data-source/session-source/pending-actions";
import { SessionCounterRepo } from "@/lib/data-source/session-source/counters";

export { SessionAccountRepo } from "@/lib/data-source/session-source/accounts";
export { SessionInvoiceRepo } from "@/lib/data-source/session-source/invoices";
export { SessionActionLogRepo } from "@/lib/data-source/session-source/action-logs";
export { SessionPendingActionRepo } from "@/lib/data-source/session-source/pending-actions";
export { SessionCounterRepo } from "@/lib/data-source/session-source/counters";

/**
 * DataSource implementation that operates entirely in memory against
 * a SessionState. Every read and write is scoped to the provided
 * SessionState instance.
 *
 * Never touches DynamoDB. The seed data is loaded once from the
 * canonical `lib/dynamo/seed-data.ts` constants at construction time.
 */
export class SessionDataSource implements DataSource {
  readonly source = "session" as const;

  readonly accounts: SessionAccountRepo;
  readonly invoices: SessionInvoiceRepo;
  readonly actionLogs: SessionActionLogRepo;
  readonly pendingActions: SessionPendingActionRepo;
  readonly counters: SessionCounterRepo;

  private readonly state: SessionState;

  constructor(state: SessionState) {
    this.state = state;
    this.accounts = new SessionAccountRepo(state);
    this.invoices = new SessionInvoiceRepo(state);
    this.actionLogs = new SessionActionLogRepo(state);
    this.pendingActions = new SessionPendingActionRepo(state);
    this.counters = new SessionCounterRepo(state);
  }

  /**
   * Wipe and re-seed the session in place.
   * Preserves the session id and creation time.
   * All maps and indexes are replaced.
   * The counter is automatically reset because its backing value is
   * stored on the SessionState via the SessionCounterRepo.
   */
  async wipe(): Promise<void> {
    const fresh = buildSessionState(getAppNow());
    // Preserve identity metadata from the original session
    const id = this.state.id;
    const createdAt = this.state.createdAt;
    this.state.accounts = fresh.accounts;
    this.state.invoices = fresh.invoices;
    this.state.actionLogs = fresh.actionLogs;
    this.state.pendingActions = fresh.pendingActions;
    this.state.accountIdByName = fresh.accountIdByName;
    this.state.invoiceIdByNumber = fresh.invoiceIdByNumber;
    this.state.invoiceIdsByAccount = fresh.invoiceIdsByAccount;
    this.state.actionLogIdsByTarget = fresh.actionLogIdsByTarget;
    this.state.id = id;
    this.state.createdAt = createdAt;
    // Reset the counter so the next getNext() is re-derived from the
    // freshly seeded invoice numbers.
    delete (this.state as SessionState & { __counterNext?: number }).__counterNext;
  }
}
