import type {
  DataSource,
  AccountRepo,
  InvoiceRepo,
  ActionLogRepo,
  PendingActionRepo,
  CounterRepo,
} from "@/lib/data-source/types";
import type {
  AccountItem,
  InvoiceItem,
  ActionLogItem,
  PendingActionItem,
} from "@/lib/dynamo/entities";
import { AccountRepository } from "@/lib/dynamo/repositories/accounts";
import { InvoiceRepository } from "@/lib/dynamo/repositories/invoices";
import { ActionLogRepository } from "@/lib/dynamo/repositories/action-logs";
import { PendingActionRepository } from "@/lib/dynamo/repositories/pending-actions";
import { CounterRepository } from "@/lib/dynamo/repositories/counters";
import { seedDatabase } from "@/lib/services/seed-service";

// Singleton repo instances used by DynamoDataSource
const accountsRepo = new AccountRepository();
const invoicesRepo = new InvoiceRepository();
const actionLogsRepo = new ActionLogRepository();
const pendingActionsRepo = new PendingActionRepository();
const countersRepo = new CounterRepository();

/**
 * DataSource implementation that delegates every call to the existing
 * DynamoDB-backed singletons. This is the "real" data path for scripts,
 * the founder sandbox, and as the default fallback when no session context
 * is active.
 */
export class DynamoDataSource implements DataSource {
  readonly source = "dynamo" as const;

  readonly accounts: AccountRepo = {
    create: (item: AccountItem) => accountsRepo.create(item),
    getById: (id: string) => accountsRepo.getById(id),
    findByName: (name: string) => accountsRepo.findByName(name),
    listAll: () => accountsRepo.listAll(),
    updateById: (id, expectedVersion, updates) =>
      accountsRepo.updateById(id, expectedVersion, updates),
  };

  readonly invoices: InvoiceRepo = {
    create: (item: InvoiceItem) => invoicesRepo.create(item),
    getById: (id: string) => invoicesRepo.getById(id),
    findByNumber: (number: string) => invoicesRepo.findByNumber(number),
    listAll: () => invoicesRepo.listAll(),
    listByAccount: (accountId: string) => invoicesRepo.listByAccount(accountId),
    listByAccountWithOpenStatus: (accountId: string) =>
      invoicesRepo.listByAccountWithOpenStatus(accountId),
    listOutstanding: () => invoicesRepo.listOutstanding(),
    listRecent: (limit: number) => invoicesRepo.listRecent(limit),
    updateById: (id, expectedVersion, updates) =>
      invoicesRepo.updateById(id, expectedVersion, updates),
    deleteById: (id, expectedVersion) => invoicesRepo.deleteById(id, expectedVersion),
    highestInvoiceNumber: () => invoicesRepo.highestInvoiceNumber(),
  };

  readonly actionLogs: ActionLogRepo = {
    create: (item: ActionLogItem) => actionLogsRepo.create(item),
    getById: (id: string) => actionLogsRepo.getById(id),
    findLastUndoable: (filter) => actionLogsRepo.findLastUndoable(filter),
    list: (filter) => actionLogsRepo.list(filter),
    listByTarget: async (targetId: string) => {
      const all = await actionLogsRepo.list();
      const filtered = all.filter((log) => log.targetId === targetId);
      filtered.sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
      );
      return filtered;
    },
    countAll: () => actionLogsRepo.countAll(),
    updateById: (id, updates) => actionLogsRepo.updateById(id, updates),
    markReverted: (id, revertedAt) => actionLogsRepo.markReverted(id, revertedAt),
    markBlocked: (id) => actionLogsRepo.markBlocked(id),
    markExecuted: (id, undoAvailable) => actionLogsRepo.markExecuted(id, undoAvailable),
  };

  readonly pendingActions: PendingActionRepo = {
    create: (item: PendingActionItem) => pendingActionsRepo.create(item),
    getById: (id: string) => pendingActionsRepo.getById(id),
    listAll: () => pendingActionsRepo.listAll(),
    countAll: () => pendingActionsRepo.countAll(),
    updateStatus: (id, status, extra) =>
      pendingActionsRepo.updateStatus(id, status, extra),
  };

  readonly counters: CounterRepo = {
    getNext: () => countersRepo.getNext(),
    reset: () => countersRepo.reset(),
  };

  async wipe(): Promise<void> {
    await seedDatabase();
  }
}

/** Singleton DynamoDataSource instance used as the default fallback. */
export const dynamoDataSource = new DynamoDataSource();
