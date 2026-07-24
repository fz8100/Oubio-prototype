import type { InvoiceFilterArgs } from "@/lib/agent/tools";

export interface MetricSpec {
  agg: "count" | "sum" | "avg" | "min" | "max";
  field?: "amountCents";
  filter?: InvoiceFilterArgs;
}

export type AccountStatus = "Active" | "At Risk" | "Lead" | "Churned";

/** Server-verified aggregate over ACCOUNTS (not invoices). */
export interface AccountAggSpec {
  accountAgg: "count" | "sum";
  field?: "mrrCents" | "openInvoiceAmountCents" | "openInvoiceCount";
  status?: AccountStatus;
}

export interface MetricItem {
  label: string;
  source:
    | MetricSpec
    | AccountAggSpec
    | { invoiceNumber: string; field: string }
    | { accountName: string; field: string };
}

export interface RenderTableColumn {
  key: string;
  label: string;
  align?: "left" | "right";
  format?: "text" | "currency" | "date" | "status";
}

export interface ChartSeriesSpec {
  label: string;
  source: MetricSpec;
  semantic?: "neutral" | "positive" | "warning" | "danger" | "info";
}

export interface RenderBlock {
  kind: "metrics";
  items: MetricItem[];
  columns?: 2 | 3 | 4;
}

export interface RenderTableBlock {
  kind: "table";
  entity: "invoice" | "account";
  keys: string[];
  columns: RenderTableColumn[];
  title?: string;
  emptyMessage?: string;
  footerLabel?: string;
}

export interface RenderChartBlock {
  kind: "chart";
  chartType: "donut" | "bar" | "line";
  title?: string;
  groupBy: "status" | "account";
  categories: string[];
  series: ChartSeriesSpec[];
}

export type AnyRenderBlock =
  | RenderBlock
  | RenderTableBlock
  | RenderChartBlock
  | { kind: "note"; text: string };

export interface RenderSpec {
  title: string;
  narrative?: string;
  subtitle?: string;
  blocks: AnyRenderBlock[];
}
