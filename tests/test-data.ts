/**
 * Vitest helper: exposes a small repository-style facade to tests.
 *
 * Tests that call wrapped route handlers need both the test setup and
 * the API request to read/write from the same in-memory `SessionDataSource`.
 * `setActiveDataSource()` is called from each test's `beforeEach` so the
 * global `testData` facade points at the active session. Tests that do
 * not need a session can leave the default `dynamoDataSource` in place.
 */
import { dynamoDataSource } from "@/lib/data-source";
import type { DataSource } from "@/lib/data-source";
import type {
  AccountItem,
  InvoiceItem,
  ActionLogItem,
  PendingActionItem,
} from "@/lib/dynamo/entities";

let active: DataSource = dynamoDataSource;

/** Point the `testData` facade at a new data source (typically a session). */
export function setActiveDataSource(ds: DataSource): void {
  active = ds;
}

/** Reset the facade back to the DynamoDB source. */
export function resetActiveDataSource(): void {
  active = dynamoDataSource;
}

/** Return the active DataSource. */
export function getActiveDataSource(): DataSource {
  return active;
}

export const testData = {
  get accounts() {
    return active.accounts;
  },
  get invoices() {
    return active.invoices;
  },
  get actionLogs() {
    return active.actionLogs;
  },
  get pendingActions() {
    return active.pendingActions;
  },
};

export type { AccountItem, InvoiceItem, ActionLogItem, PendingActionItem };
