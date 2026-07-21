import type { DataSource } from "@/lib/data-source";
import type { InvoiceItem, InvoiceStatus } from "@/lib/dynamo/entities";
import { z } from "zod";
import { dateOnlySchema } from "@/lib/date-only";
import { utcMidnightFromDateOnly, startOfFollowingUtcDayFromString } from "@/lib/dates";

export const invoiceFilterSchema = z
  .object({
    status: z.enum(["Draft", "Pending", "Overdue", "Paid"]).optional(),
    minimumAmountCents: z
      .string()
      .regex(/^\d+$/)
      .transform(Number)
      .pipe(z.number().int().safe().positive())
      .or(z.number().int().safe().positive())
      .optional(),
    accountName: z.string().trim().min(1).optional(),
    search: z.string().trim().min(1).optional(),
    dateFrom: dateOnlySchema.optional(),
    dateTo: dateOnlySchema.optional(),
  })
  .strict()
  .refine(
    (filter) => !filter.dateFrom || !filter.dateTo || filter.dateTo >= filter.dateFrom,
    {
      message: "The end date must be on or after the start date",
      path: ["dateTo"],
    },
  );

export type InvoiceFilter = z.infer<typeof invoiceFilterSchema>;

export interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  accountId: string;
  accountName: string;
  amountCents: number;
  status: string;
  issuedAt: Date;
  dueAt: Date;
  description: string;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

function toRow(invoice: InvoiceItem, accountName: string): InvoiceRow {
  return {
    id: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    accountId: invoice.accountId,
    accountName,
    amountCents: invoice.amountCents,
    status: invoice.status,
    issuedAt: new Date(invoice.issuedAt),
    dueAt: new Date(invoice.dueAt),
    description: invoice.description,
    version: invoice.version,
    createdAt: new Date(invoice.createdAt),
    updatedAt: new Date(invoice.updatedAt),
  };
}

async function decorateWithAccount(
  ds: DataSource,
  _items: InvoiceItem[],
  accountIds: Set<string>,
): Promise<Map<string, string>> {
  if (accountIds.size === 0) return new Map();
  const map = new Map<string, string>();
  await Promise.all(
    Array.from(accountIds).map(async (id) => {
      const acc = await ds.accounts.getById(id);
      if (acc) map.set(id, acc.name);
    }),
  );
  return map;
}

function applyFilters(
  items: InvoiceItem[],
  filter: InvoiceFilter,
  accountNameLookup: Map<string, string>,
): InvoiceItem[] {
  let result = items;
  if (filter.status) {
    result = result.filter((inv) => inv.status === filter.status);
  }
  if (filter.minimumAmountCents !== undefined) {
    const min = filter.minimumAmountCents;
    result = result.filter((inv) => inv.amountCents > min);
  }
  if (filter.accountName) {
    const needle = filter.accountName.toLowerCase();
    result = result.filter((inv) => {
      const name = accountNameLookup.get(inv.accountId) ?? "";
      return name.toLowerCase().includes(needle);
    });
  }
  if (filter.search) {
    const needle = filter.search.toLowerCase();
    result = result.filter((inv) => {
      const name = accountNameLookup.get(inv.accountId) ?? "";
      return (
        inv.invoiceNumber.toLowerCase().includes(needle) ||
        name.toLowerCase().includes(needle)
      );
    });
  }
  if (filter.dateFrom || filter.dateTo) {
    result = result.filter((inv) => {
      const issued = new Date(inv.issuedAt);
      if (filter.dateFrom) {
        const from = utcMidnightFromDateOnly(filter.dateFrom);
        if (issued < from) return false;
      }
      if (filter.dateTo) {
        const until = startOfFollowingUtcDayFromString(filter.dateTo);
        if (issued >= until) return false;
      }
      return true;
    });
  }
  return result;
}

function sortInvoices(items: InvoiceItem[]): InvoiceItem[] {
  const sorted = [...items];
  sorted.sort((left, right) => {
    const createdDiff =
      new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime();
    if (createdDiff !== 0) return createdDiff;
    return right.invoiceNumber.localeCompare(left.invoiceNumber);
  });
  return sorted;
}

export async function listInvoices(
  ds: DataSource,
  filter: InvoiceFilter = {},
): Promise<InvoiceRow[]> {
  const all = await ds.invoices.listAll();
  const accountIds = new Set(all.map((inv) => inv.accountId));
  const accountNames = await decorateWithAccount(ds, all, accountIds);
  const filtered = applyFilters(all, filter, accountNames);
  const sorted = sortInvoices(filtered);
  return sorted.map((inv) => toRow(inv, accountNames.get(inv.accountId) ?? ""));
}

export async function getInvoiceById(
  ds: DataSource,
  id: string,
): Promise<InvoiceRow | null> {
  const invoice = await ds.invoices.getById(id);
  if (!invoice) return null;
  const account = await ds.accounts.getById(invoice.accountId);
  return toRow(invoice, account?.name ?? "");
}

export async function getInvoiceByNumber(
  ds: DataSource,
  invoiceNumber: string,
): Promise<InvoiceRow | null> {
  const invoice = await ds.invoices.findByNumber(invoiceNumber);
  if (!invoice) return null;
  const account = await ds.accounts.getById(invoice.accountId);
  return toRow(invoice, account?.name ?? "");
}

export type { InvoiceItem, InvoiceStatus };
