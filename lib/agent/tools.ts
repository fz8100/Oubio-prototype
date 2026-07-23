import type { DataSource } from "@/lib/data-source";
import { listInvoices, type InvoiceRow, getInvoiceByNumber } from "@/lib/queries/invoices";
import { listAccounts } from "@/lib/queries/accounts";
import { getDashboardMetrics } from "@/lib/queries/dashboard";
import {
  applyInvoiceFilters,
  sortInvoices,
  sortAccounts,
  computeAggregate,
  compactInvoiceRow,
  compactAccountRow,
  toNumber,
  toStringArray,
  toString,
  type QueryInvoicesArgs,
  type QueryAccountsArgs,
  type AggregateInvoicesArgs,
  type AggregateResult,
} from "@/lib/agent/tool-helpers";

export {
  AGENT_TOOL_SCHEMAS,
} from "@/lib/agent/tool-schemas";

export {
  WRITE_TOOL_SCHEMAS,
  ALL_AGENT_TOOL_SCHEMAS,
} from "@/lib/agent/write-tool-schemas";

export {
  type ToolName,
  type InvoiceFilterArgs,
  type CompactInvoiceRow,
  type CompactAccountRow,
  type AggregateResult,
  type ToolResult,
} from "@/lib/agent/tool-helpers";

export async function executeReadTool(
  name: string,
  rawArgs: Record<string, unknown>,
  ds: DataSource,
): Promise<import("@/lib/agent/tool-helpers").ToolResult> {
  switch (name) {
    case "query_invoices": {
      const args = rawArgs as QueryInvoicesArgs;
      let invoices = await listInvoices(ds, {});
      invoices = applyInvoiceFilters(invoices, {
        statuses: toStringArray(args.statuses),
        accountNames: toStringArray(args.accountNames),
        minimumAmountCents: toNumber(args.minimumAmountCents),
        maximumAmountCents: toNumber(args.maximumAmountCents),
        dueFrom: toString(args.dueFrom),
        dueTo: toString(args.dueTo),
        issuedFrom: toString(args.issuedFrom),
        issuedTo: toString(args.issuedTo),
      });
      invoices = sortInvoices(
        invoices,
        toString(args.sortBy),
        toString(args.sortDir),
      );
      const limit = toNumber(args.limit);
      if (limit !== undefined) invoices = invoices.slice(0, limit);
      const compact = invoices.map(compactInvoiceRow);
      return {
        content: JSON.stringify(compact),
        invoices,
        compactInvoices: compact,
      };
    }
    case "query_accounts": {
      const args = rawArgs as QueryAccountsArgs;
      let accounts = await listAccounts(ds, {
        status: toString(args.status) as "Active" | "At Risk" | "Lead" | "Churned" | undefined,
        search: toString(args.search),
      });
      accounts = sortAccounts(accounts, toString(args.sortBy), toString(args.sortDir));
      const limit = toNumber(args.limit);
      if (limit !== undefined) accounts = accounts.slice(0, limit);
      const compact = accounts.map(compactAccountRow);
      return {
        content: JSON.stringify(compact),
        accounts,
        compactAccounts: compact,
      };
    }
    case "aggregate_invoices": {
      const args = rawArgs as unknown as AggregateInvoicesArgs;
      let invoices = await listInvoices(ds, {});
      if (args.filter) {
        invoices = applyInvoiceFilters(invoices, {
          statuses: toStringArray(args.filter.statuses),
          accountNames: toStringArray(args.filter.accountNames),
          minimumAmountCents: toNumber(args.filter.minimumAmountCents),
          maximumAmountCents: toNumber(args.filter.maximumAmountCents),
          dueFrom: toString(args.filter.dueFrom),
          dueTo: toString(args.filter.dueTo),
          issuedFrom: toString(args.filter.issuedFrom),
          issuedTo: toString(args.filter.issuedTo),
        });
      }
      const metric = args.metric ?? "count";
      const field = args.field ?? "amountCents";
      const groupBy = args.groupBy === "status" || args.groupBy === "account"
        ? args.groupBy
        : undefined;

      const groups: Array<{ key: string; value: number }> | undefined = groupBy
        ? (() => {
            const map = new Map<string, InvoiceRow[]>();
            for (const inv of invoices) {
              const key = groupBy === "status"
                ? inv.status
                : inv.accountName;
              const list = map.get(key) ?? [];
              list.push(inv);
              map.set(key, list);
            }
            return Array.from(map.entries())
              .map(([key, rows]) => ({
                key,
                value: computeAggregate(rows, metric, field),
              }))
              .sort((a, b) => b.value - a.value);
          })()
        : undefined;

      const value = computeAggregate(invoices, metric, field);
      const result: AggregateResult = {
        metric,
        field,
        value,
        groups,
        totalCount: invoices.length,
      };
      return {
        content: JSON.stringify(result),
        invoices,
        aggregate: result,
      };
    }
    case "get_invoice": {
      const args = rawArgs as { invoiceNumber?: string };
      const number = toString(args.invoiceNumber);
      if (!number) {
        return { content: JSON.stringify({ error: "invoiceNumber is required" }) };
      }
      const match = await getInvoiceByNumber(ds, number);
      const compact = match ? compactInvoiceRow(match) : null;
      return {
        content: JSON.stringify(compact),
        singleInvoice: match ?? null,
        compactInvoices: compact ? [compact] : [],
      };
    }
    case "get_account": {
      const args = rawArgs as { name?: string };
      const name = toString(args.name);
      if (!name) {
        return { content: JSON.stringify({ error: "name is required" }) };
      }
      const all = await listAccounts(ds, {});
      const match = all.find((a) => a.name.toLowerCase() === name.toLowerCase());
      const compact = match ? compactAccountRow(match) : null;
      return {
        content: JSON.stringify(compact),
        singleAccount: match ?? null,
        compactAccounts: compact ? [compact] : [],
      };
    }
    case "get_dashboard_metrics": {
      const metrics = await getDashboardMetrics(ds);
      return {
        content: JSON.stringify({
          activeMrrCents: metrics.activeMrrCents,
          activeAccounts: metrics.activeAccounts,
          atRiskAccounts: metrics.atRiskAccounts,
          pendingCount: metrics.pendingCount,
          pendingAmountCents: metrics.pendingAmountCents,
          overdueCount: metrics.overdueCount,
          overdueAmountCents: metrics.overdueAmountCents,
          outstandingCount: metrics.outstandingCount,
          outstandingAmountCents: metrics.outstandingAmountCents,
          paidCount: metrics.paidCount,
          paidAmountCents: metrics.paidAmountCents,
          draftCount: metrics.draftCount,
          draftAmountCents: metrics.draftAmountCents,
          totalInvoiceCount: metrics.totalInvoiceCount,
          totalInvoiceAmountCents: metrics.totalInvoiceAmountCents,
        }),
        dashboardMetrics: metrics,
      };
    }
    default:
      return { content: JSON.stringify({ error: `Unknown tool: ${name}` }) };
  }
}
