import { PrismaClient } from "@prisma/client";
import { ACCOUNTS, INVOICES } from "../../prisma/seed-data";
import type { InvoiceSeed } from "../../prisma/seed-data";
import { getAppNow, utcMidnightFromCanonicalDate } from "@/lib/dates";

export interface SeedResult {
  accountCount: number;
  invoiceCount: number;
}

export interface SeedDatabaseOptions {
  afterAccountsCreated?: () => void | Promise<void>;
}

/**
 * Transactional seed/reset domain service.
 * Used by the Prisma seed CLI, the demo:reset script, and the future
 * protected hosted reset handler.
 *
 * Every missing account relation throws immediately and aborts the
 * transaction, guaranteeing all-or-nothing data.
 */
export async function seedDatabase(
  prisma: PrismaClient,
  options: SeedDatabaseOptions = {},
): Promise<SeedResult> {
  const seedTimestamp = getAppNow();
  return prisma.$transaction(async (tx) => {
    // Clear audit and pending data
    await tx.pendingAction.deleteMany();
    await tx.actionLog.deleteMany();
    await tx.invoice.deleteMany();
    await tx.account.deleteMany();

    // Seed accounts
    const accountMap = new Map<string, string>();
    for (const acc of ACCOUNTS) {
      const created = await tx.account.create({
        data: { ...acc, createdAt: seedTimestamp, updatedAt: seedTimestamp },
      });
      accountMap.set(created.name, created.id);
    }

    await options.afterAccountsCreated?.();

    // Seed invoices
    for (const inv of INVOICES) {
      const accountId = accountMap.get(inv.accountName);
      if (!accountId) {
        throw new Error(
          `Missing account "${inv.accountName}" for invoice ${inv.invoiceNumber}. Seed aborted.`,
        );
      }
      await tx.invoice.create({
        data: invoiceSeedToRecord(inv, accountId, seedTimestamp),
      });
    }

    const accountCount = await tx.account.count();
    const invoiceCount = await tx.invoice.count();
    return { accountCount, invoiceCount };
  });
}

function invoiceSeedToRecord(inv: InvoiceSeed, accountId: string, seedTimestamp: Date) {
  return {
    invoiceNumber: inv.invoiceNumber,
    accountId,
    amountCents: inv.amountCents,
    status: inv.status,
    issuedAt: utcMidnightFromCanonicalDate(inv.issuedAt),
    dueAt: utcMidnightFromCanonicalDate(inv.dueAt),
    description: inv.description,
    createdAt: seedTimestamp,
    updatedAt: seedTimestamp,
  };
}
