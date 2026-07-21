import type {
  AccountItem,
  InvoiceItem,
  ActionLogItem,
  PendingActionItem,
} from "@/lib/dynamo/entities";
import type { SessionState } from "@/lib/session/types";

/**
 * Plain-object representation of SessionState suitable for JSON
 * serialization and DynamoDB storage. Maps become Records, Sets
 * become string arrays.
 */
export interface SerializedSessionState {
  id: string;
  createdAt: string;
  lastActivityAt: string;
  expiresAt: string;
  accounts: Record<string, AccountItem>;
  invoices: Record<string, InvoiceItem>;
  actionLogs: Record<string, ActionLogItem>;
  pendingActions: Record<string, PendingActionItem>;
  accountIdByName: Record<string, string>;
  invoiceIdByNumber: Record<string, string>;
  invoiceIdsByAccount: Record<string, string[]>;
  actionLogIdsByTarget: Record<string, string[]>;
}

function mapToRecord<V>(map: Map<string, V>): Record<string, V> {
  const record: Record<string, V> = {};
  for (const [key, value] of map) {
    record[key] = value;
  }
  return record;
}

function recordToMap<V>(record: Record<string, V>): Map<string, V> {
  const map = new Map<string, V>();
  for (const key of Object.keys(record)) {
    const value = record[key];
    if (value !== undefined) {
      map.set(key, value);
    }
  }
  return map;
}

function mapSetToRecord(
  map: Map<string, Set<string>>,
): Record<string, string[]> {
  const record: Record<string, string[]> = {};
  for (const [key, set] of map) {
    record[key] = [...set];
  }
  return record;
}

function recordToMapSet(
  record: Record<string, string[]>,
): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  for (const key of Object.keys(record)) {
    const value = record[key];
    if (value !== undefined) {
      map.set(key, new Set(value));
    }
  }
  return map;
}

/**
 * Convert a live SessionState (with Maps and Sets) into a plain object
 * suitable for DynamoDB storage.
 */
export function serializeSessionState(
  state: SessionState,
): SerializedSessionState {
  return {
    id: state.id,
    createdAt: state.createdAt,
    lastActivityAt: state.lastActivityAt,
    expiresAt: state.expiresAt,
    accounts: mapToRecord(state.accounts),
    invoices: mapToRecord(state.invoices),
    actionLogs: mapToRecord(state.actionLogs),
    pendingActions: mapToRecord(state.pendingActions),
    accountIdByName: mapToRecord(state.accountIdByName),
    invoiceIdByNumber: mapToRecord(state.invoiceIdByNumber),
    invoiceIdsByAccount: mapSetToRecord(state.invoiceIdsByAccount),
    actionLogIdsByTarget: mapToRecord(state.actionLogIdsByTarget),
  };
}

/**
 * Reconstruct a live SessionState from a plain serialized object.
 */
export function deserializeSessionState(
  data: SerializedSessionState,
): SessionState {
  return {
    id: data.id,
    createdAt: data.createdAt,
    lastActivityAt: data.lastActivityAt,
    expiresAt: data.expiresAt,
    accounts: recordToMap(data.accounts),
    invoices: recordToMap(data.invoices),
    actionLogs: recordToMap(data.actionLogs),
    pendingActions: recordToMap(data.pendingActions),
    accountIdByName: recordToMap(data.accountIdByName),
    invoiceIdByNumber: recordToMap(data.invoiceIdByNumber),
    invoiceIdsByAccount: recordToMapSet(data.invoiceIdsByAccount),
    actionLogIdsByTarget: recordToMap(data.actionLogIdsByTarget),
  };
}
