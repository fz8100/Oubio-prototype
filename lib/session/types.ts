import type {
  AccountItem,
  InvoiceItem,
  ActionLogItem,
  PendingActionItem,
} from "@/lib/dynamo/entities";

/** Idle timeout in milliseconds (30 minutes). */
export const SESSION_IDLE_MS = 30 * 60 * 1000;

/** Cookie Max-Age in seconds (30 minutes). */
export const SESSION_MAX_AGE_SECONDS = 30 * 60;

/**
 * Per-session in-memory state.
 * Created once per visitor session and persisted in the SessionStore.
 */
export interface SessionState {
  /** UUID v4 session identifier. */
  id: string;
  /** ISO 8601 UTC creation timestamp. */
  createdAt: string;
  /** ISO 8601 UTC timestamp of the last request that touched this session. */
  lastActivityAt: string;
  /** ISO 8601 UTC expiry timestamp (lastActivityAt + 30 minutes). */
  expiresAt: string;

  /** All accounts keyed by id. */
  accounts: Map<string, AccountItem>;
  /** All invoices keyed by id. */
  invoices: Map<string, InvoiceItem>;
  /** All action logs keyed by id. */
  actionLogs: Map<string, ActionLogItem>;
  /** All pending actions keyed by id. */
  pendingActions: Map<string, PendingActionItem>;

  /** Index: account name -> account id. */
  accountIdByName: Map<string, string>;
  /** Index: invoice number -> invoice id. */
  invoiceIdByNumber: Map<string, string>;
  /** Index: account id -> set of invoice ids belonging to that account. */
  invoiceIdsByAccount: Map<string, Set<string>>;
  /** Index: target id -> array of action log ids in creation order. */
  actionLogIdsByTarget: Map<string, string[]>;
}

/**
 * Check whether a session has expired relative to the given clock time.
 */
export function isSessionExpired(state: SessionState, now: Date): boolean {
  return new Date(state.expiresAt).getTime() <= now.getTime();
}
