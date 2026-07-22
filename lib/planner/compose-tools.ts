import type { DataSource } from "@/lib/data-source";
import { listInvoices, type InvoiceRow } from "@/lib/queries/invoices";
import { listAccounts, type AccountRow } from "@/lib/queries/accounts";
import { getDashboardMetrics } from "@/lib/queries/dashboard";
import type { CanvasDocument } from "@/lib/canvas/schema";
import { formatCentsCompact } from "@/lib/money";
import { generatedAt, nextId } from "@/lib/canvas/composers-shared";
import { startOfFollowingUtcDayFromString, parseDateOnly } from "@/lib/dates";

export const COMPOSE_TOOLS = [
  {
    type: "function",
    function: {
      name: "list_accounts",
      description:
        "List CRM accounts, optionally filtered by status. Each row includes " +
        "the account's open (unpaid) invoice count and total. Statuses: " +
        "Active, At Risk, Lead, Churned.",
      parameters: {
        type: "object",
        properties: {
          status: { type: "string", enum: ["Active", "At Risk", "Lead", "Churned"] },
          search: { type: "string" },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_invoices",
      description:
        "List invoices, optionally filtered by one or more statuses, a minimum " +
        "amount in cents, and/or a set of account names. Pass multiple statuses " +
        "to combine them (e.g. Pending + Overdue for 'outstanding'/'unpaid'). " +
        "Statuses: Draft, Pending, Overdue, Paid.",
      parameters: {
        type: "object",
        properties: {
          statuses: {
            type: "array",
            items: { type: "string", enum: ["Draft", "Pending", "Overdue", "Paid"] },
          },
          minimumAmountCents: { type: "integer" },
          accountNames: { type: "array", items: { type: "string" } },
          dueFrom: { type: "string", description: "Due date lower bound (YYYY-MM-DD)." },
          dueTo: { type: "string", description: "Due date upper bound (YYYY-MM-DD)." },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "rank_accounts_by_outstanding",
      description:
        "List accounts sorted by outstanding (unpaid) invoice amount, highest first. " +
        "Use for 'top N', 'who owes most/least', or ranking queries. Pass `limit` to cap results.",
      parameters: {
        type: "object",
        properties: { limit: { type: "integer" } },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_dashboard_metrics",
      description:
        "Get aggregate receivables metrics (counts and totals by status for the current month).",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "summarize_invoices",
      description:
        "Get aggregate totals (count and amount) for invoices matching the given filters. " +
        "Use this for questions about 'how much', 'total', 'how many', 'balance', " +
        "or 'aggregate' — it returns server-computed numbers, not individual rows.",
      parameters: {
        type: "object",
        properties: {
          statuses: {
            type: "array",
            items: { type: "string", enum: ["Draft", "Pending", "Overdue", "Paid"] },
          },
          minimumAmountCents: { type: "integer" },
          accountNames: { type: "array", items: { type: "string" } },
          dueFrom: { type: "string", description: "Due date lower bound (YYYY-MM-DD)." },
          dueTo: { type: "string", description: "Due date upper bound (YYYY-MM-DD)." },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "present",
      description:
        "Render the final answer once the necessary data has been gathered. " +
        "Choose which dataset to display as the primary table.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Concise descriptive heading." },
          dataset: { type: "string", enum: ["invoices", "accounts", "summary"] },
        },
        required: ["title", "dataset"],
        additionalProperties: false,
      },
    },
  },
] as const;

export interface InvoiceSummary {
  count: number;
  totalCents: number;
  breakdown: Array<{ status: string; count: number; totalCents: number }>;
}

export interface ToolRunResult {
  content: string;
  invoices?: InvoiceRow[];
  accounts?: AccountRow[];
  summary?: InvoiceSummary;
  noMatchingAccounts?: boolean;
  unmatchedAccountNames?: string[];
}

type ToolArgs = Record<string, unknown>;

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

async function queryInvoices(args: ToolArgs, ds: DataSource): Promise<{ invoices: InvoiceRow[]; noMatchingAccounts: boolean; unmatchedAccountNames: string[] }> {
  const minimumAmountCents =
    typeof args.minimumAmountCents === "number" && args.minimumAmountCents > 0
      ? Math.floor(args.minimumAmountCents)
      : undefined;
  let invoices = await listInvoices(ds, {
    ...(minimumAmountCents !== undefined ? { minimumAmountCents } : {}),
  });
  const statuses = Array.isArray(args.statuses)
    ? (args.statuses.filter((s): s is string => typeof s === "string") as string[])
    : [];
  if (statuses.length > 0) {
    const set = new Set(statuses);
    invoices = invoices.filter((inv) => set.has(inv.status));
  }
  const accountNames = Array.isArray(args.accountNames)
    ? (args.accountNames.filter((n): n is string => typeof n === "string") as string[])
    : [];
  let noMatchingAccounts = false;
  let unmatchedAccountNames: string[] = [];
  if (accountNames.length > 0) {
    const set = new Set(accountNames.map((n) => n.toLowerCase()));
    invoices = invoices.filter((inv) => set.has(inv.accountName.toLowerCase()));
    // Check existence via accounts list (not invoice emptiness)
    const allAccounts = await listAccounts(ds, {});
    const known = new Set(allAccounts.map((a) => a.name.toLowerCase()));
    unmatchedAccountNames = accountNames.filter((n) => !known.has(n.toLowerCase()));
    noMatchingAccounts = accountNames.length > 0 && unmatchedAccountNames.length === accountNames.length;
  }
  const dueFrom = typeof args.dueFrom === "string" ? parseDateOnly(args.dueFrom) : null;
  const dueTo = typeof args.dueTo === "string" ? parseDateOnly(args.dueTo) : null;
  if (dueFrom) {
    invoices = invoices.filter((inv) => inv.dueAt >= dueFrom);
  }
  if (dueTo) {
    const upper = startOfFollowingUtcDayFromString(args.dueTo as string);
    invoices = invoices.filter((inv) => inv.dueAt < upper);
  }
  return { invoices, noMatchingAccounts, unmatchedAccountNames };
}
/** Execute a single read tool against the session data source. */
export async function runReadTool(
  name: string, args: ToolArgs, ds: DataSource,
): Promise<ToolRunResult> {
  if (name === "list_accounts") {
    const status = asString(args.status) as
      | "Active" | "At Risk" | "Lead" | "Churned" | undefined;
    const search = asString(args.search);
    const accounts = await listAccounts(ds, {
      ...(status ? { status } : {}),
      ...(search ? { search } : {}),
    });
    const compact = accounts.map((a) => ({ name: a.name, status: a.status, ownerName: a.ownerName, plan: a.plan, mrrCents: a.mrrCents, openInvoiceCount: a.openInvoiceCount, openInvoiceAmountCents: a.openInvoiceAmountCents }));
    return { content: JSON.stringify(compact), accounts };
  }
  if (name === "rank_accounts_by_outstanding") {
    let accounts = await listAccounts(ds, {});
    accounts.sort((a, b) => b.openInvoiceAmountCents - a.openInvoiceAmountCents);
    if (typeof args.limit === "number" && args.limit > 0) accounts = accounts.slice(0, args.limit);
    const compact = accounts.map((a) => ({ name: a.name, status: a.status, openInvoiceCount: a.openInvoiceCount, openInvoiceAmountCents: a.openInvoiceAmountCents }));
    return { content: JSON.stringify(compact), accounts };
  }
  if (name === "list_invoices") {
    const { invoices, noMatchingAccounts, unmatchedAccountNames } = await queryInvoices(args, ds);
    const compact = invoices.map((inv) => ({ invoiceNumber: inv.invoiceNumber, accountName: inv.accountName, amountCents: inv.amountCents, status: inv.status, dueAt: inv.dueAt.toISOString().slice(0, 10) }));
    return { content: JSON.stringify(compact), invoices, noMatchingAccounts, unmatchedAccountNames };
  }
  if (name === "get_dashboard_metrics") {
    const metrics = await getDashboardMetrics(ds);
    return { content: JSON.stringify(metrics) };
  }
  if (name === "summarize_invoices") {
    const { invoices, noMatchingAccounts, unmatchedAccountNames } = await queryInvoices(args, ds);
    const totalCents = invoices.reduce((sum, inv) => sum + inv.amountCents, 0);
    const breakdownMap = new Map<string, { count: number; totalCents: number }>();
    for (const inv of invoices) {
      const entry = breakdownMap.get(inv.status) ?? { count: 0, totalCents: 0 };
      entry.count++; entry.totalCents += inv.amountCents; breakdownMap.set(inv.status, entry);
    }
    const breakdown = Array.from(breakdownMap.entries()).map(([s, d]) => ({ status: s, ...d }));
    return { content: JSON.stringify({ count: invoices.length, totalCents, breakdown }), invoices, summary: { count: invoices.length, totalCents, breakdown }, noMatchingAccounts, unmatchedAccountNames };
  }
  return { content: JSON.stringify({ error: `Unknown tool: ${name}` }) };
}

export function composeComposedInvoiceSurface(
  requestLabel: string,
  title: string,
  invoices: InvoiceRow[],
): CanvasDocument {
  const total = invoices.reduce((sum, row) => sum + row.amountCents, 0);
  const count = invoices.length;
  return {
    id: nextId("compose"),
    requestLabel,
    title,
    subtitle: `${count} invoice${count === 1 ? "" : "s"} totaling ${formatCentsCompact(total)}`,
    status: "READY",
    generatedAt: generatedAt(),
    blocks: [
      {
        type: "metric_grid",
        id: "compose-metrics",
        columns: 2,
        metrics: [
          { label: "Invoices", value: String(count), icon: "invoice", semantic: "info" },
          { label: "Total", value: formatCentsCompact(total), icon: "dollar", semantic: "neutral" },
        ],
      },
      {
        type: "data_table",
        id: "compose-table",
        title: `${count} result${count === 1 ? "" : "s"}`,
        columns: [
          { key: "invoiceNumber", label: "Invoice" },
          { key: "accountName", label: "Account" },
          { key: "status", label: "Status", format: "status" },
          { key: "amountCents", label: "Amount", align: "right", format: "currency" },
          { key: "dueAt", label: "Due", format: "date" },
        ],
        rows: invoices.map((row) => ({
          id: row.id, invoiceNumber: row.invoiceNumber, accountName: row.accountName,
          status: row.status, amountCents: row.amountCents, dueAt: row.dueAt.toISOString(),
        })),
        emptyMessage: "No invoices match this request.",
        footer: { label: "Total", value: formatCentsCompact(total) },
      },
    ],
  };
}

export function composeComposedAccountSurface(
  requestLabel: string, title: string, accounts: AccountRow[],
): CanvasDocument {
  const openTotal = accounts.reduce((sum, a) => sum + a.openInvoiceAmountCents, 0);
  const count = accounts.length;
  return {
    id: nextId("compose"), requestLabel, title,
    subtitle: `${count} account${count === 1 ? "" : "s"}, ${formatCentsCompact(openTotal)} open`,
    status: "READY", generatedAt: generatedAt(),
    blocks: [
      {
        type: "metric_grid", id: "compose-metrics", columns: 2,
        metrics: [
          { label: "Accounts", value: String(count), icon: "account", semantic: "info" },
          { label: "Open receivables", value: formatCentsCompact(openTotal), icon: "dollar", semantic: "neutral" },
        ],
      },
      {
        type: "data_table", id: "compose-table",
        title: `${count} result${count === 1 ? "" : "s"}`,
        columns: [
          { key: "name", label: "Account" },
          { key: "status", label: "Status", format: "status" },
          { key: "ownerName", label: "Owner" },
          { key: "plan", label: "Plan" },
          { key: "openInvoiceAmountCents", label: "Open", align: "right", format: "currency" },
        ],
        rows: accounts.map((a) => ({
          id: a.id, name: a.name, status: a.status, ownerName: a.ownerName,
          plan: a.plan, openInvoiceAmountCents: a.openInvoiceAmountCents,
        })),
        emptyMessage: "No accounts match this request.",
        footer: { label: "Open receivables", value: formatCentsCompact(openTotal) },
      },
    ],
  };
}
