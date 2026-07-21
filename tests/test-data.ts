/**
 * Vitest helper: exposes a small repository-style facade to tests
 * so they can read and mutate the shared DynamoDB demo table without
 * importing the Prisma client.
 */
import { accounts, invoices, actionLogs, pendingActions } from "@/lib/dynamo";
import type {
  AccountItem,
  InvoiceItem,
  ActionLogItem,
  PendingActionItem,
} from "@/lib/dynamo/entities";

export const testData = {
  accounts,
  invoices,
  actionLogs,
  pendingActions,
};

export type { AccountItem, InvoiceItem, ActionLogItem, PendingActionItem };
