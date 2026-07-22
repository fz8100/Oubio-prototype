/**
 * Read-only tool definitions and dispatch for the compositional planner.
 *
 * These tools expose the existing query primitives to the LLM so it can chain
 * them (e.g. filter accounts, then list those accounts' invoices) to answer a
 * single request that spans more than one capability — without a bespoke
 * server branch per combination.
 *
 * SAFETY: every tool is read-only, its arguments are validated, and every
 * number rendered to the user is computed here on the server from real query
 * results. The model chooses WHICH data to gather and display; it never
 * supplies figures.
 */
import type { DataSource } from "@/lib/data-source";
import { listInvoices, type InvoiceRow } from "@/lib/queries/invoices";
import { listAccounts, type AccountRow } from "@/lib/queries/accounts";
import { getDashboardMetrics } from "@/lib/queries/dashboard";
import type { CanvasDocument } from "@/lib/canvas/schema";
import { formatCentsCompact } from "@/lib/money";
import { generatedAt, nextId } from "@/lib/canvas/composers-shared";

/** OpenAI-style tool definitions handed to the provider. */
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
        },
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
      name: "present",
      description:
        "Render the final answer once the necessary data has been gathered. " +
        "Choose which dataset to display as the primary table.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Concise descriptive heading." },
          dataset: { type: "string", enum: ["invoices", "accounts"] },
        },
        required: ["title", "dataset"],
        additionalProperties: false,
      },
    },
  },
] as const;

export interface ToolRunResult {
  /** Compact JSON string returned to the model as the tool result. */
  content: string;
  /** Captured for server-side rendering when the model calls `present`. */
  invoices?: InvoiceRow[];
  accounts?: AccountRow[];
}

type ToolArgs = Record<string, unknown>;

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

/** Execute a single read tool against the session data source. */
export async function runReadTool(
  name: string,
  args: ToolArgs,
  ds: DataSource,
): Promise<ToolRunResult> {
  if (name === "list_accounts") {
    const status = asString(args.status) as
      | "Active"
      | "At Risk"
      | "Lead"
      | "Churned"
      | undefined;
    const search = asString(args.search);
    const accounts = await listAccounts(ds, {
      ...(status ? { status } : {}),
      ...(search ? { search } : {}),
    });
    const compact = accounts.map((a) => ({
      name: a.name,
      status: a.status,
      ownerName: a.ownerName,
      plan: a.plan,
      mrrCents: a.mrrCents,
      openInvoiceCount: a.openInvoiceCount,
      openInvoiceAmountCents: a.openInvoiceAmountCents,
    }));
    return { content: JSON.stringify(compact), accounts };
  }

  if (name === "list_invoices") {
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
    if (accountNames.length > 0) {
      const set = new Set(accountNames.map((n) => n.toLowerCase()));
      invoices = invoices.filter((inv) => set.has(inv.accountName.toLowerCase()));
    }
    const compact = invoices.map((inv) => ({
      invoiceNumber: inv.invoiceNumber,
      accountName: inv.accountName,
      amountCents: inv.amountCents,
      status: inv.status,
      dueAt: inv.dueAt.toISOString().slice(0, 10),
    }));
    return { content: JSON.stringify(compact), invoices };
  }

  if (name === "get_dashboard_metrics") {
    const metrics = await getDashboardMetrics(ds);
    return { content: JSON.stringify(metrics) };
  }

  return { content: JSON.stringify({ error: `Unknown tool: ${name}` }) };
}

// ── Trusted renderers (all figures computed here from real rows) ──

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
          {
            label: "Invoices",
            value: String(count),
            icon: "invoice",
            semantic: "info",
          },
          {
            label: "Total",
            value: formatCentsCompact(total),
            icon: "dollar",
            semantic: "neutral",
          },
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
          id: row.id,
          invoiceNumber: row.invoiceNumber,
          accountName: row.accountName,
          status: row.status,
          amountCents: row.amountCents,
          dueAt: row.dueAt.toISOString(),
        })),
        emptyMessage: "No invoices match this request.",
        footer: { label: "Total", value: formatCentsCompact(total) },
      },
    ],
  };
}

export function composeComposedAccountSurface(
  requestLabel: string,
  title: string,
  accounts: AccountRow[],
): CanvasDocument {
  const openTotal = accounts.reduce((sum, a) => sum + a.openInvoiceAmountCents, 0);
  const count = accounts.length;
  return {
    id: nextId("compose"),
    requestLabel,
    title,
    subtitle: `${count} account${count === 1 ? "" : "s"}, ${formatCentsCompact(openTotal)} open`,
    status: "READY",
    generatedAt: generatedAt(),
    blocks: [
      {
        type: "metric_grid",
        id: "compose-metrics",
        columns: 2,
        metrics: [
          { label: "Accounts", value: String(count), icon: "account", semantic: "info" },
          {
            label: "Open receivables",
            value: formatCentsCompact(openTotal),
            icon: "dollar",
            semantic: "neutral",
          },
        ],
      },
      {
        type: "data_table",
        id: "compose-table",
        title: `${count} result${count === 1 ? "" : "s"}`,
        columns: [
          { key: "name", label: "Account" },
          { key: "status", label: "Status", format: "status" },
          { key: "ownerName", label: "Owner" },
          { key: "plan", label: "Plan" },
          { key: "openInvoiceAmountCents", label: "Open", align: "right", format: "currency" },
        ],
        rows: accounts.map((a) => ({
          id: a.id,
          name: a.name,
          status: a.status,
          ownerName: a.ownerName,
          plan: a.plan,
          openInvoiceAmountCents: a.openInvoiceAmountCents,
        })),
        emptyMessage: "No accounts match this request.",
        footer: { label: "Open receivables", value: formatCentsCompact(openTotal) },
      },
    ],
  };
}
