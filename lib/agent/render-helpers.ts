import type { InvoiceRow } from "@/lib/queries/invoices";
import type { AccountRow } from "@/lib/queries/accounts";
import type { RenderTableColumn, MetricItem } from "@/lib/agent/render-types";

export function getInvoiceField(inv: InvoiceRow, field: string): number {
  if (field === "amountCents") return inv.amountCents;
  return 0;
}

export function getAccountField(acc: AccountRow, field: string): number {
  if (field === "openInvoiceAmountCents") return acc.openInvoiceAmountCents;
  if (field === "openInvoiceCount") return acc.openInvoiceCount;
  if (field === "mrrCents") return acc.mrrCents;
  return 0;
}

export function invoiceFieldLabel(field: string): string {
  if (field === "amountCents") return "Amount";
  return field;
}

export function accountFieldLabel(field: string): string {
  if (field === "openInvoiceAmountCents") return "Open Amount";
  if (field === "openInvoiceCount") return "Open Invoices";
  if (field === "mrrCents") return "MRR";
  return field;
}

const METRIC_ICONS: Record<
  string,
  "invoice" | "clock" | "dollar" | "account" | "trend"
> = {
  amountCents: "dollar",
  openInvoiceAmountCents: "dollar",
  mrrCents: "dollar",
  openInvoiceCount: "invoice",
};

export function metricIcon(
  field: string,
): "invoice" | "clock" | "dollar" | "account" | "trend" {
  return METRIC_ICONS[field] ?? "trend";
}

// ── Chart helpers ──

const STATUS_VALUES = new Set(["Draft", "Pending", "Overdue", "Paid"]);

export function inferGroupBy(categories: string[]): string | null {
  if (categories.length === 0) return null;
  if (categories.every((c) => STATUS_VALUES.has(c))) return "status";
  return null;
}

// ── Table column sanitisation ──
//
// The model may emit table columns without the required `key` (it sometimes
// supplies only a `label`). A missing/invalid key would make the whole canvas
// document fail schema validation and surface as an error. We sanitise every
// column to a valid known key — inferring from the label when possible — and
// fall back to a sensible default column set when nothing is recoverable, so a
// table request can never produce an invalid document.

export type TableEntity = "invoice" | "account";

const INVOICE_COLUMN_KEYS = new Set([
  "invoiceNumber", "accountName", "amountCents", "status", "dueAt", "issuedAt", "description",
]);
const ACCOUNT_COLUMN_KEYS = new Set([
  "name", "status", "ownerName", "plan", "mrrCents", "openInvoiceCount", "openInvoiceAmountCents",
]);

const COLUMN_LABELS: Record<string, string> = {
  invoiceNumber: "Invoice", accountName: "Account", amountCents: "Amount",
  status: "Status", dueAt: "Due", issuedAt: "Issued", description: "Description",
  name: "Account", ownerName: "Owner", plan: "Plan", mrrCents: "MRR",
  openInvoiceCount: "Open Invoices", openInvoiceAmountCents: "Open Amount",
};

const DEFAULT_COLUMNS: Record<TableEntity, RenderTableColumn[]> = {
  invoice: [
    { key: "invoiceNumber", label: "Invoice" },
    { key: "accountName", label: "Account" },
    { key: "amountCents", label: "Amount", align: "right", format: "currency" },
    { key: "status", label: "Status", format: "status" },
    { key: "dueAt", label: "Due", format: "date" },
  ],
  account: [
    { key: "name", label: "Account" },
    { key: "status", label: "Status", format: "status" },
    { key: "openInvoiceAmountCents", label: "Open Amount", align: "right", format: "currency" },
    { key: "openInvoiceCount", label: "Open Invoices", align: "right" },
  ],
};

const LABEL_INFERENCE: Array<{ entity: TableEntity; test: RegExp; key: string }> = [
  { entity: "invoice", test: /invoice|number|\binv\b|#/i, key: "invoiceNumber" },
  { entity: "invoice", test: /account|customer|client/i, key: "accountName" },
  { entity: "invoice", test: /amount|total|value|balance/i, key: "amountCents" },
  { entity: "invoice", test: /due/i, key: "dueAt" },
  { entity: "invoice", test: /issue/i, key: "issuedAt" },
  { entity: "invoice", test: /desc/i, key: "description" },
  { entity: "invoice", test: /status|state/i, key: "status" },
  { entity: "account", test: /open.*amount|outstanding|balance/i, key: "openInvoiceAmountCents" },
  { entity: "account", test: /open.*(invoice|count)|\bcount\b/i, key: "openInvoiceCount" },
  { entity: "account", test: /owner/i, key: "ownerName" },
  { entity: "account", test: /plan|tier/i, key: "plan" },
  { entity: "account", test: /mrr|recurring/i, key: "mrrCents" },
  { entity: "account", test: /status|state/i, key: "status" },
  { entity: "account", test: /account|name|customer|client/i, key: "name" },
];

function inferKeyFromLabel(entity: TableEntity, label: unknown): string | null {
  if (typeof label !== "string") return null;
  for (const rule of LABEL_INFERENCE) {
    if (rule.entity !== entity) continue;
    if (rule.test.test(label)) return rule.key;
  }
  return null;
}

export function sanitizeTableColumns(
  entity: TableEntity,
  raw: unknown,
): RenderTableColumn[] {
  const validKeys = entity === "invoice" ? INVOICE_COLUMN_KEYS : ACCOUNT_COLUMN_KEYS;
  const cols: RenderTableColumn[] = [];
  const seen = new Set<string>();
  if (Array.isArray(raw)) {
    for (const entry of raw) {
      const obj =
        entry && typeof entry === "object" ? (entry as Record<string, unknown>) : {};
      let key =
        typeof obj.key === "string" && validKeys.has(obj.key) ? obj.key : undefined;
      if (!key) {
        const inferred = inferKeyFromLabel(entity, obj.label);
        if (inferred && validKeys.has(inferred)) key = inferred;
      }
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const label =
        typeof obj.label === "string" && obj.label.length > 0
          ? obj.label
          : COLUMN_LABELS[key] ?? key;
      const align = obj.align === "left" || obj.align === "right" ? obj.align : undefined;
      const format =
        obj.format === "text" ||
        obj.format === "currency" ||
        obj.format === "date" ||
        obj.format === "status"
          ? obj.format
          : undefined;
      cols.push({
        key,
        label,
        ...(align ? { align } : {}),
        ...(format ? { format } : {}),
      });
    }
  }
  return cols.length > 0 ? cols : DEFAULT_COLUMNS[entity];
}

// ── Metric resolvability ──
//
// A metric value only makes sense for numeric fields. If the model points a
// metric at a non-numeric field (e.g. an invoice number or a due date), the
// resolver would return 0 and render a misleading "$0". Such items are dropped
// instead. `count` aggregates are always resolvable.

export function isMetricSourceResolvable(source: MetricItem["source"]): boolean {
  if ("accountAgg" in source) {
    if (source.accountAgg === "count") return true;
    const field = source.field ?? "mrrCents";
    return (
      field === "mrrCents" ||
      field === "openInvoiceAmountCents" ||
      field === "openInvoiceCount"
    );
  }
  if ("invoiceNumber" in source) {
    return source.field === "amountCents";
  }
  if ("accountName" in source) {
    return (
      source.field === "openInvoiceAmountCents" ||
      source.field === "openInvoiceCount" ||
      source.field === "mrrCents"
    );
  }
  if (source.agg === "count") return true;
  const field = source.field ?? "amountCents";
  return field === "amountCents";
}
