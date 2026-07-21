import type { DataSource } from "@/lib/data-source";
import type { AccountItem, InvoiceItem } from "@/lib/dynamo/entities";
import { z } from "zod";

export const accountFilterSchema = z
  .object({
    status: z.enum(["Active", "At Risk", "Lead", "Churned"]).optional(),
    search: z.string().trim().min(1).optional(),
    sortBy: z.enum(["name_asc", "name_desc", "mrr_desc", "mrr_asc"]).optional(),
  })
  .strict();

export type AccountFilter = z.infer<typeof accountFilterSchema>;

export interface AccountRow {
  id: string;
  name: string;
  industry: string;
  ownerName: string;
  status: string;
  plan: string;
  mrrCents: number;
  contactName: string;
  contactEmail: string;
  version: number;
  openInvoiceCount: number;
  openInvoiceAmountCents: number;
  updatedAt: Date;
}

type SortKey = "name_asc" | "name_desc" | "mrr_desc" | "mrr_asc";

function sortAccounts(items: AccountItem[], sortBy: SortKey | undefined): AccountItem[] {
  const direction = sortBy ?? "name_asc";
  const sorted = [...items];
  sorted.sort((left, right) => {
    let comparison = 0;
    if (direction === "name_asc" || direction === "name_desc") {
      comparison = left.name.localeCompare(right.name);
    } else {
      comparison = left.mrrCents - right.mrrCents;
    }
    const sign = direction === "name_desc" || direction === "mrr_desc" ? -1 : 1;
    if (comparison !== 0) return comparison * sign;
    return left.id.localeCompare(right.id);
  });
  return sorted;
}

function filterAccounts(items: AccountItem[], filter: AccountFilter): AccountItem[] {
  let result = items;
  if (filter.status) {
    result = result.filter((acc) => acc.status === filter.status);
  }
  if (filter.search) {
    const needle = filter.search.toLowerCase();
    result = result.filter(
      (acc) =>
        acc.name.toLowerCase().includes(needle) ||
        acc.contactName.toLowerCase().includes(needle) ||
        acc.contactEmail.toLowerCase().includes(needle),
    );
  }
  return result;
}

export async function listAccounts(
  ds: DataSource,
  filter: AccountFilter = {},
): Promise<AccountRow[]> {
  const all = await ds.accounts.listAll();
  const filtered = filterAccounts(all, filter);
  const sorted = sortAccounts(filtered, filter.sortBy);

  const aggregates = new Map<string, { count: number; amount: number }>();
  for (const acc of sorted) {
    const open = await ds.invoices.listByAccountWithOpenStatus(acc.id);
    const sum = open.reduce((total, inv) => total + inv.amountCents, 0);
    aggregates.set(acc.id, { count: open.length, amount: sum });
  }

  return sorted.map((acc) => {
    const agg = aggregates.get(acc.id) ?? { count: 0, amount: 0 };
    return {
      id: acc.id,
      name: acc.name,
      industry: acc.industry,
      ownerName: acc.ownerName,
      status: acc.status,
      plan: acc.plan,
      mrrCents: acc.mrrCents,
      contactName: acc.contactName,
      contactEmail: acc.contactEmail,
      version: acc.version,
      openInvoiceCount: agg.count,
      openInvoiceAmountCents: agg.amount,
      updatedAt: new Date(acc.updatedAt),
    };
  });
}

export async function getAccountById(
  ds: DataSource,
  id: string,
): Promise<AccountRow | null> {
  const acc = await ds.accounts.getById(id);
  if (!acc) return null;
  const open = await ds.invoices.listByAccountWithOpenStatus(acc.id);
  const openAmount = open.reduce((total, inv) => total + inv.amountCents, 0);
  return {
    id: acc.id,
    name: acc.name,
    industry: acc.industry,
    ownerName: acc.ownerName,
    status: acc.status,
    plan: acc.plan,
    mrrCents: acc.mrrCents,
    contactName: acc.contactName,
    contactEmail: acc.contactEmail,
    version: acc.version,
    openInvoiceCount: open.length,
    openInvoiceAmountCents: openAmount,
    updatedAt: new Date(acc.updatedAt),
  };
}

export type { AccountItem, InvoiceItem };
