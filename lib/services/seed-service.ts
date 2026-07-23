import { newId } from "@/lib/dynamo/ids";
import { getAppNow, utcMidnightFromCanonicalDate } from "@/lib/dates";
import { ACCOUNTS, INVOICES } from "@/lib/dynamo/seed-data";
import type { InvoiceSeed } from "@/lib/dynamo/seed-data";
import {
  accounts as accountsRepo,
  invoices as invoicesRepo,
  actionLogs as actionLogsRepo,
  pendingActions as pendingActionsRepo,
  dataAccess,
} from "@/lib/dynamo";
import { AccountRepository } from "@/lib/dynamo/repositories/accounts";
import { InvoiceRepository } from "@/lib/dynamo/repositories/invoices";
import {
  runTransaction,
  TransactionConflictError,
  type TransactOperation,
} from "@/lib/dynamo/transactions";
import type { AccountItem, InvoiceItem } from "@/lib/dynamo/entities";

export interface SeedResult {
  accountCount: number;
  invoiceCount: number;
}

export interface SeedDatabaseOptions {
  afterAccountsCreated?: () => void | Promise<void>;
}

const SEED_TRANSACTION_LIMIT = 100;

/**
 * Seed/reset domain service for the DynamoDB-backed Oubio demo.
 * Used by the seed CLI, the demo:reset script, and the protected
 * hosted reset handler. Wipes all entity items, then atomically
 * creates the exact fixtures in a single TransactWriteItems call.
 *
 * The `afterAccountsCreated` hook is invoked BEFORE the wipe so a
 * failure leaves the table untouched. This matches the Prisma
 * `prisma.$transaction(...)` semantics the original fixture relied
 * on: a thrown hook aborts the entire seed.
 */
export async function seedDatabase(
  options: SeedDatabaseOptions = {},
): Promise<SeedResult> {
  await options.afterAccountsCreated?.();

  const seedTimestamp = getAppNow();

  const accountMap = new Map<string, string>();
  const accountItems: AccountItem[] = [];
  for (const acc of ACCOUNTS) {
    const id = newId();
    accountMap.set(acc.name, id);
    accountItems.push(
      AccountRepository.toItem({
        id,
        name: acc.name,
        industry: acc.industry,
        ownerName: acc.ownerName,
        status: acc.status,
        plan: acc.plan,
        mrrCents: acc.mrrCents,
        contactName: acc.contactName,
        contactEmail: acc.contactEmail,
        version: 1,
        createdAt: seedTimestamp,
        updatedAt: seedTimestamp,
      }),
    );
  }

  const invoiceItems: InvoiceItem[] = [];
  for (const inv of INVOICES) {
    const accountId = accountMap.get(inv.accountName);
    if (!accountId) {
      throw new Error(
        `Missing account "${inv.accountName}" for invoice ${inv.invoiceNumber}. Seed aborted.`,
      );
    }
    invoiceItems.push(
      InvoiceRepository.toItem({
        id: newId(),
        invoiceNumber: inv.invoiceNumber,
        accountId,
        amountCents: inv.amountCents,
        status: inv.status as InvoiceItem["status"],
        issuedAt: utcMidnightFromCanonicalDate(inv.issuedAt),
        dueAt: utcMidnightFromCanonicalDate(inv.dueAt),
        description: inv.description,
        version: 1,
        createdAt: seedTimestamp,
        updatedAt: seedTimestamp,
      }),
    );
  }

  const existingKeys = await dataAccess.scanAllKeysPublic();
  const totalItems = existingKeys.length + accountItems.length + invoiceItems.length;
  if (totalItems > SEED_TRANSACTION_LIMIT) {
    throw new Error(
      `Transactional seed exceeded ${SEED_TRANSACTION_LIMIT} items (${totalItems}); wipe or split the fixture.`,
    );
  }

  const operations: TransactOperation[] = [
    ...existingKeys.map((key) => ({ Delete: { Key: key } })),
    ...accountItems.map((item): TransactOperation => ({
      Put: {
        Item: item,
        ConditionExpression: "attribute_not_exists(PK)",
      },
    })),
    ...invoiceItems.map((item): TransactOperation => ({
      Put: {
        Item: item,
        ConditionExpression: "attribute_not_exists(PK)",
      },
    })),
  ];

  const MAX_RETRIES = 3;
  let lastError: unknown;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      if (attempt > 0) {
        // Re-scan keys on retry — concurrent writes may have changed the table.
        const retryKeys = await dataAccess.scanAllKeysPublic();
        const retryTotal =
          retryKeys.length + accountItems.length + invoiceItems.length;
        if (retryTotal > SEED_TRANSACTION_LIMIT) {
          throw new Error(
            `Transactional seed exceeded ${SEED_TRANSACTION_LIMIT} items (${retryTotal}); wipe or split the fixture.`,
          );
        }
        const retryOps: TransactOperation[] = [
          ...retryKeys.map((key) => ({ Delete: { Key: key } })),
          ...accountItems.map((item): TransactOperation => ({
            Put: {
              Item: item,
              ConditionExpression: "attribute_not_exists(PK)",
            },
          })),
          ...invoiceItems.map((item): TransactOperation => ({
            Put: {
              Item: item,
              ConditionExpression: "attribute_not_exists(PK)",
            },
          })),
        ];
        await runTransaction(retryOps);
      } else {
        await runTransaction(operations);
      }
      return {
        accountCount: accountItems.length,
        invoiceCount: invoiceItems.length,
      };
    } catch (error) {
      if (error instanceof TransactionConflictError) {
        lastError = error;
        // Exponential backoff: 100ms, 400ms, 1600ms
        if (attempt < MAX_RETRIES) {
          await new Promise((r) => setTimeout(r, 100 * 4 ** attempt));
        }
        continue;
      }
      throw error;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new TransactionConflictError("Seed failed after max retries");
}

void accountsRepo;
void invoicesRepo;
void actionLogsRepo;
void pendingActionsRepo;

export type { InvoiceSeed };
