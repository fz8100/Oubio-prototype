import type {
  AccountItem,
  InvoiceItem,
  ActionLogItem,
  PendingActionItem,
  ActionLogActionType,
  ActionLogStatus,
  EntityType,
  PendingActionStatus,
} from "@/lib/dynamo/entities";

export type DataSourceName = "dynamo" | "session";

// ── Account repo ─────────────────────────────────────────────

export interface AccountRepo {
  /**
   * Insert a new account item.
   * Throws if an item with the same PK/SK already exists (putItemIfAbsent semantics).
   */
  create(item: AccountItem): Promise<void>;

  /** Retrieve an account by id, or null if not found. */
  getById(id: string): Promise<AccountItem | null>;

  /** Look up a single account by exact name via the ACCNAME GSI2 index. */
  findByName(name: string): Promise<AccountItem | null>;

  /** Return all accounts, sorted by GSI1 (STATUS#NAME). */
  listAll(): Promise<AccountItem[]>;

  /**
   * Update an account with expected-version optimistic concurrency.
   * Computes `GSI1SK` from the new/current status and name.
   * @throws Error("Account not found") if the id is unknown or the version does not match.
   */
  updateById(
    id: string,
    expectedVersion: number,
    updates: Partial<Omit<AccountItem, "PK" | "SK" | "entityType" | "id">>,
  ): Promise<AccountItem>;
}

// ── Invoice repo ─────────────────────────────────────────────

export interface InvoiceRepo {
  /**
   * Insert a new invoice item.
   * Throws if an item with the same PK/SK already exists.
   */
  create(item: InvoiceItem): Promise<void>;

  /** Retrieve an invoice by id, or null if not found. */
  getById(id: string): Promise<InvoiceItem | null>;

  /** Look up an invoice by exact invoice number via the INVNUM GSI2 index. */
  findByNumber(invoiceNumber: string): Promise<InvoiceItem | null>;

  /** Return all invoices, sorted by GSI1 descending (most recent updated first). */
  listAll(): Promise<InvoiceItem[]>;

  /** Return invoices for a single account, sorted by GSI3 descending. */
  listByAccount(accountId: string): Promise<InvoiceItem[]>;

  /**
   * Return invoices for a single account that are still open
   * (status "Pending" or "Overdue"), used for dashboard attention calculations.
   */
  listByAccountWithOpenStatus(accountId: string): Promise<InvoiceItem[]>;

  /** Return only invoices with status "Pending" or "Overdue". */
  listOutstanding(): Promise<InvoiceItem[]>;

  /** Return the most recently updated invoices, up to `limit`. */
  listRecent(limit: number): Promise<InvoiceItem[]>;

  /**
   * Update an invoice with expected-version optimistic concurrency.
   * Recomputes `GSI1SK` and `GSI3SK` from the new updatedAt timestamp.
   * @throws Error("Invoice not found") if the id is unknown or the version does not match.
   */
  updateById(
    id: string,
    expectedVersion: number,
    updates: Partial<Omit<InvoiceItem, "PK" | "SK" | "entityType" | "id">>,
  ): Promise<InvoiceItem>;

  /**
   * Delete an invoice with expected-version optimistic concurrency.
   * First updates to check the version, then deletes.
   * @throws if the version does not match.
   */
  deleteById(id: string, expectedVersion: number): Promise<void>;

  /** Return the invoice with the highest (most recent) invoice number, or null if none. */
  highestInvoiceNumber(): Promise<string | null>;
}

// ── ActionLog repo ───────────────────────────────────────────

export interface ActionLogRepo {
  /** Insert a new action log item (no version check — always a new id). */
  create(item: ActionLogItem): Promise<void>;

  /** Retrieve an action log by id, or null if not found. */
  getById(id: string): Promise<ActionLogItem | null>;

  /**
   * Find the most recent EXECUTED action log with `undoAvailable: true`.
   * Optional filters for entityType and actionType narrow the search.
   * Returns null if no eligible log exists.
   */
  findLastUndoable(filter?: {
    entityTypeValue?: EntityType;
    actionType?: ActionLogActionType;
  }): Promise<ActionLogItem | null>;

  /** List action logs, optionally filtered by status and limited by take. */
  list(filter?: { status?: ActionLogStatus; take?: number }): Promise<ActionLogItem[]>;

  /**
   * List action logs targeting a specific entity id.
   * Returns logs in creation order (ascending).
   */
  listByTarget(targetId: string): Promise<ActionLogItem[]>;

  /** Count all action logs. */
  countAll(): Promise<number>;

  /** Update arbitrary fields on an action log by id (no version check). */
  updateById(
    id: string,
    updates: Partial<Omit<ActionLogItem, "PK" | "SK" | "entityType" | "id">>,
  ): Promise<void>;

  /** Set status to REVERTED and store the revertedAt timestamp. */
  markReverted(id: string, revertedAt: Date): Promise<void>;

  /** Set status to REVERT_BLOCKED and undoAvailable to false. */
  markBlocked(id: string): Promise<void>;

  /** Set status to EXECUTED and set the undoAvailable flag. */
  markExecuted(id: string, undoAvailable: boolean): Promise<void>;
}

// ── PendingAction repo ───────────────────────────────────────

export interface PendingActionRepo {
  /** Insert a new pending action item. */
  create(item: PendingActionItem): Promise<void>;

  /** Retrieve a pending action by id, or null if not found. */
  getById(id: string): Promise<PendingActionItem | null>;

  /** Return all pending actions, sorted by creation time descending. */
  listAll(): Promise<PendingActionItem[]>;

  /** Count all pending actions. */
  countAll(): Promise<number>;

  /**
   * Update the status of a pending action.
   * Optionally sets the `executedAt` timestamp.
   */
  updateStatus(
    id: string,
    status: PendingActionStatus,
    extra?: { executedAt?: Date },
  ): Promise<void>;
}

// ── Counter repo ─────────────────────────────────────────────

export interface CounterRepo {
  /**
   * Return the next value in a monotonically increasing sequence.
   * Within the DynamoDB source this reads and increments a persisted meta item.
   * Within the session source this is a purely in-memory counter.
   */
  getNext(): Promise<number>;

  /** Reset the counter to its initial state. */
  reset(): Promise<void>;
}

// ── DataSource ───────────────────────────────────────────────

export interface DataSource {
  /** Identifies whether this source is backed by DynamoDB or an in-memory session. */
  readonly source: DataSourceName;

  readonly accounts: AccountRepo;
  readonly invoices: InvoiceRepo;
  readonly actionLogs: ActionLogRepo;
  readonly pendingActions: PendingActionRepo;
  readonly counters: CounterRepo;

  /**
   * Wipe and re-seed all data.
   * - DynamoDB source: calls `seedDatabase()` to wipe and re-create the full fixture.
   * - Session source: rebuilds state from the seed-data.ts constants.
   */
  wipe(): Promise<void>;
}

export type { AccountItem, InvoiceItem, ActionLogItem, PendingActionItem };
