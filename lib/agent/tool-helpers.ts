import type { InvoiceRow } from "@/lib/queries/invoices";
import type { AccountRow } from "@/lib/queries/accounts";
import type { DashboardMetrics } from "@/lib/queries/dashboard";
import { parseDateOnly, startOfFollowingUtcDayFromString } from "@/lib/dates";

export type ToolName =
  | "query_invoices"
  | "query_accounts"
  | "aggregate_invoices"
  | "get_invoice"
  | "get_account"
  | "get_dashboard_metrics";

export interface InvoiceFilterArgs {
  statuses?: string[];
  accountNames?: string[];
  minimumAmountCents?: number;
  maximumAmountCents?: number;
  dueFrom?: string;
  dueTo?: string;
  issuedFrom?: string;
  issuedTo?: string;
}

export interface QueryInvoicesArgs extends InvoiceFilterArgs {
  sortBy?: "amount" | "dueAt" | "issuedAt" | "invoiceNumber";
  sortDir?: "asc" | "desc";
  limit?: number;
}

export interface QueryAccountsArgs {
  status?: string;
  search?: string;
  sortBy?: "name" | "openAmount" | "mrr";
  sortDir?: "asc" | "desc";
  limit?: number;
}

export interface AggregateInvoicesArgs {
  groupBy?: "status" | "account" | "none";
  metric: "count" | "sum" | "avg" | "min" | "max";
  field?: string;
  filter?: InvoiceFilterArgs;
}

export interface CompactInvoiceRow {
  invoiceNumber: string;
  accountName: string;
  amountCents: number;
  status: string;
  dueAt: string;
  issuedAt: string;
}

export interface CompactAccountRow {
  name: string;
  status: string;
  ownerName: string;
  plan: string;
  mrrCents: number;
  openInvoiceCount: number;
  openInvoiceAmountCents: number;
}

export interface AggregateResult {
  metric: string;
  field: string;
  value: number;
  groups?: Array<{ key: string; value: number }>;
  totalCount: number;
}

export interface ToolResult {
  content: string;
  invoices?: InvoiceRow[];
  accounts?: AccountRow[];
  compactInvoices?: CompactInvoiceRow[];
  compactAccounts?: CompactAccountRow[];
  aggregate?: AggregateResult;
  dashboardMetrics?: DashboardMetrics;
  singleInvoice?: InvoiceRow | null;
  singleAccount?: AccountRow | null;
}

export function applyInvoiceFilters(
  invoices: InvoiceRow[],
  filter: InvoiceFilterArgs,
): InvoiceRow[] {
  let result = invoices;
  if (filter.statuses && filter.statuses.length > 0) {
    const set = new Set(filter.statuses);
    result = result.filter((inv) => set.has(inv.status));
  }
  if (filter.accountNames && filter.accountNames.length > 0) {
    const lower = new Set(filter.accountNames.map((n) => n.toLowerCase()));
    result = result.filter((inv) => lower.has(inv.accountName.toLowerCase()));
  }
  if (filter.minimumAmountCents !== undefined) {
    const min = filter.minimumAmountCents;
    result = result.filter((inv) => inv.amountCents >= min);
  }
  if (filter.maximumAmountCents !== undefined) {
    const max = filter.maximumAmountCents;
    result = result.filter((inv) => inv.amountCents <= max);
  }
  if (filter.dueFrom) {
    const from = parseDateOnly(filter.dueFrom);
    if (from) result = result.filter((inv) => inv.dueAt >= from);
  }
  if (filter.dueTo) {
    const upper = startOfFollowingUtcDayFromString(filter.dueTo);
    result = result.filter((inv) => inv.dueAt < upper);
  }
  if (filter.issuedFrom) {
    const from = parseDateOnly(filter.issuedFrom);
    if (from) result = result.filter((inv) => inv.issuedAt >= from);
  }
  if (filter.issuedTo) {
    const upper = startOfFollowingUtcDayFromString(filter.issuedTo);
    result = result.filter((inv) => inv.issuedAt < upper);
  }
  return result;
}

export function sortInvoices(
  invoices: InvoiceRow[],
  sortBy: string | undefined,
  sortDir: string | undefined,
): InvoiceRow[] {
  const sorted = [...invoices];
  const dir = sortDir === "desc" ? -1 : 1;
  sorted.sort((a, b) => {
    let cmp = 0;
    switch (sortBy) {
      case "amount":
        cmp = a.amountCents - b.amountCents;
        break;
      case "dueAt":
        cmp = a.dueAt.getTime() - b.dueAt.getTime();
        break;
      case "issuedAt":
        cmp = a.issuedAt.getTime() - b.issuedAt.getTime();
        break;
      case "invoiceNumber":
      default:
        cmp = a.invoiceNumber.localeCompare(b.invoiceNumber);
        break;
    }
    return cmp * dir;
  });
  return sorted;
}

export function sortAccounts(
  accounts: AccountRow[],
  sortBy: string | undefined,
  sortDir: string | undefined,
): AccountRow[] {
  const sorted = [...accounts];
  const dir = sortDir === "desc" ? -1 : 1;
  sorted.sort((a, b) => {
    let cmp = 0;
    switch (sortBy) {
      case "openAmount":
        cmp = a.openInvoiceAmountCents - b.openInvoiceAmountCents;
        break;
      case "mrr":
        cmp = a.mrrCents - b.mrrCents;
        break;
      case "name":
      default:
        cmp = a.name.localeCompare(b.name);
        break;
    }
    return cmp * dir;
  });
  return sorted;
}

export function computeAggregate(
  invoices: InvoiceRow[],
  metric: string,
  field: string,
): number {
  const values = invoices.map((inv) => {
    if (field === "amountCents") return inv.amountCents;
    return 0;
  });
  if (values.length === 0) return 0;
  switch (metric) {
    case "count":
      return invoices.length;
    case "sum":
      return values.reduce((s, v) => s + v, 0);
    case "avg":
      return Math.round(values.reduce((s, v) => s + v, 0) / values.length);
    case "min":
      return Math.min(...values);
    case "max":
      return Math.max(...values);
    default:
      return 0;
  }
}

export function compactInvoiceRow(inv: InvoiceRow): CompactInvoiceRow {
  return {
    invoiceNumber: inv.invoiceNumber,
    accountName: inv.accountName,
    amountCents: inv.amountCents,
    status: inv.status,
    dueAt: inv.dueAt.toISOString().slice(0, 10),
    issuedAt: inv.issuedAt.toISOString().slice(0, 10),
  };
}

export function compactAccountRow(acc: AccountRow): CompactAccountRow {
  return {
    name: acc.name,
    status: acc.status,
    ownerName: acc.ownerName,
    plan: acc.plan,
    mrrCents: acc.mrrCents,
    openInvoiceCount: acc.openInvoiceCount,
    openInvoiceAmountCents: acc.openInvoiceAmountCents,
  };
}

export function toNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
    return Math.floor(value);
  }
  return undefined;
}

export function toStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const strings = value.filter((v): v is string => typeof v === "string");
  return strings.length > 0 ? strings : undefined;
}

export function toString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}
