import { getAppNow } from "@/lib/dates";
import { newId } from "@/lib/dynamo/ids";
import { ACCOUNTS, INVOICES } from "@/lib/dynamo/seed-data";
import { AccountRepository } from "@/lib/dynamo/repositories/accounts";
import { InvoiceRepository } from "@/lib/dynamo/repositories/invoices";
import type {
  AccountItem,
  ActionLogItem,
  InvoiceItem,
  PendingActionItem,
} from "@/lib/dynamo/entities";
import { SESSION_IDLE_MS, type SessionState } from "@/lib/session/types";

/**
 * Build a fresh SessionState from the canonical seed fixtures.
 *
 * The function is pure given the same `now` value — it does not touch
 * DynamoDB or any external state. All IDs are generated via `newId()`
 * which uses Math.random() internally for fingerprinting, so callers
 * should treat the result as non-deterministic across runs.
 *
 * @param now - Clock value used for `createdAt` / `updatedAt` / `expiresAt`.
 *              Defaults to `getAppNow()`.
 */
export function buildSessionState(now?: Date): SessionState {
  const clock = now ?? getAppNow();
  const clockIso = clock.toISOString();
  const expiresAt = new Date(clock.getTime() + SESSION_IDLE_MS).toISOString();

  const accounts = new Map<string, AccountItem>();
  const invoices = new Map<string, InvoiceItem>();
  const actionLogs = new Map<string, ActionLogItem>();
  const pendingActions = new Map<string, PendingActionItem>();
  const accountIdByName = new Map<string, string>();
  const invoiceIdByNumber = new Map<string, string>();
  const invoiceIdsByAccount = new Map<string, Set<string>>();
  const actionLogIdsByTarget = new Map<string, string[]>();

  // Build accounts
  for (const seed of ACCOUNTS) {
    const id = newId();
    const item = AccountRepository.toItem({
      id,
      name: seed.name,
      industry: seed.industry,
      ownerName: seed.ownerName,
      status: seed.status as AccountItem["status"],
      plan: seed.plan as AccountItem["plan"],
      mrrCents: seed.mrrCents,
      contactName: seed.contactName,
      contactEmail: seed.contactEmail,
      version: 1,
      createdAt: clock,
      updatedAt: clock,
    });
    accounts.set(id, item);
    accountIdByName.set(seed.name, id);
    invoiceIdsByAccount.set(id, new Set());
  }

  // Build invoices
  for (const seed of INVOICES) {
    const id = newId();
    const accountId = accountIdByName.get(seed.accountName);
    if (!accountId) {
      throw new Error(
        `Missing account "${seed.accountName}" for invoice ${seed.invoiceNumber}. Seed aborted.`,
      );
    }
    const item = InvoiceRepository.toItem({
      id,
      invoiceNumber: seed.invoiceNumber,
      accountId,
      amountCents: seed.amountCents,
      status: seed.status as InvoiceItem["status"],
      issuedAt: new Date(seed.issuedAt),
      dueAt: new Date(seed.dueAt),
      description: seed.description,
      version: 1,
      createdAt: clock,
      updatedAt: clock,
    });
    invoices.set(id, item);
    invoiceIdByNumber.set(seed.invoiceNumber, id);
    const existing = invoiceIdsByAccount.get(accountId);
    if (existing) {
      existing.add(id);
    }
  }

  return {
    id: crypto.randomUUID(),
    createdAt: clockIso,
    lastActivityAt: clockIso,
    expiresAt,
    accounts,
    invoices,
    actionLogs,
    pendingActions,
    accountIdByName,
    invoiceIdByNumber,
    invoiceIdsByAccount,
    actionLogIdsByTarget,
  };
}
