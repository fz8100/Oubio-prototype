/**
 * Vitest helper: exposes a small repository-style facade to tests
 * so they can read and mutate the shared DynamoDB demo table without
 * importing the Prisma client.
 */
import { dynamoDataSource } from "@/lib/data-source";
import type {
  AccountItem,
  InvoiceItem,
  ActionLogItem,
  PendingActionItem,
} from "@/lib/dynamo/entities";

export const testData = {
  accounts: dynamoDataSource.accounts,
  invoices: dynamoDataSource.invoices,
  actionLogs: dynamoDataSource.actionLogs,
  pendingActions: dynamoDataSource.pendingActions,
};

export type { AccountItem, InvoiceItem, ActionLogItem, PendingActionItem };
