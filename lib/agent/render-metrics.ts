import type { DataSource } from "@/lib/data-source";
import { listInvoices } from "@/lib/queries/invoices";
import { listAccounts } from "@/lib/queries/accounts";
import { executeReadTool } from "@/lib/agent/tools";
import {
  getInvoiceField,
  getAccountField,
  invoiceFieldLabel,
  accountFieldLabel,
} from "@/lib/agent/render-helpers";
import type { MetricItem } from "@/lib/agent/render-types";

/**
 * Resolve a single metric item's value from the data source. Every branch
 * returns a server-computed number — the model only supplies the source shape
 * and the display label. Account counts/MRR use `accountAgg`; invoice figures
 * use aggregates or single-record field reads.
 */
export async function resolveMetricValue(
  ds: DataSource,
  source: MetricItem["source"],
): Promise<{ value: number; label: string; isCount: boolean }> {
  if ("accountAgg" in source) {
    const accounts = await listAccounts(
      ds,
      source.status ? { status: source.status } : {},
    );
    const field = source.field ?? "mrrCents";
    if (source.accountAgg === "count") {
      return { value: accounts.length, label: "Accounts", isCount: true };
    }
    const value = accounts.reduce((sum, acc) => sum + getAccountField(acc, field), 0);
    return { value, label: accountFieldLabel(field), isCount: field === "openInvoiceCount" };
  }
  if ("invoiceNumber" in source) {
    const all = await listInvoices(ds, {});
    const inv = all.find(
      (i) => i.invoiceNumber.toLowerCase() === source.invoiceNumber.toLowerCase(),
    );
    const value = inv ? getInvoiceField(inv, source.field) : 0;
    return { value, label: invoiceFieldLabel(source.field), isCount: false };
  }
  if ("accountName" in source) {
    const all = await listAccounts(ds, {});
    const acc = all.find(
      (a) => a.name.toLowerCase() === source.accountName.toLowerCase(),
    );
    const value = acc ? getAccountField(acc, source.field) : 0;
    const isCount = source.field === "openInvoiceCount";
    return { value, label: accountFieldLabel(source.field), isCount };
  }
  const result = await executeReadTool(
    "aggregate_invoices",
    { metric: source.agg, field: source.field ?? "amountCents", filter: source.filter ?? {} },
    ds,
  );
  const isCount = source.agg === "count";
  return { value: result.aggregate?.value ?? 0, label: source.field ?? "amountCents", isCount };
}
