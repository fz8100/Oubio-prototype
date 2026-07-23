import type { InvoiceRow } from "@/lib/queries/invoices";
import type { AccountRow } from "@/lib/queries/accounts";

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
