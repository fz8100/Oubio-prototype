import type { CanvasDocument } from "@/lib/canvas/schema";
import type { InvoiceRow } from "@/lib/queries/invoices";
import type { AccountRow } from "@/lib/queries/accounts";
import { formatCentsCompact } from "@/lib/money";
import { t } from "@/locales";
import { generatedAt, nextId } from "./composers-shared";

export function composeInvoiceDetailSurface(invoice: InvoiceRow): CanvasDocument {
  const statusDisplay = invoice.status.charAt(0).toUpperCase() + invoice.status.slice(1);
  const dueDisplay = invoice.dueAt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  const issuedDisplay = invoice.issuedAt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  return {
    id: nextId("invoice-detail"),
    requestLabel: t("canvas.inspectInvoiceRequest", {
      invoice: invoice.invoiceNumber,
    }),
    title: t("canvas.invoiceDetailTitle", {
      invoice: invoice.invoiceNumber,
    }),
    subtitle: `${invoice.accountName} — ${statusDisplay}`,
    status: "READY",
    generatedAt: generatedAt(),
    blocks: [
      {
        type: "metric_grid",
        id: "invoice-detail-metrics",
        columns: 3,
        metrics: [
          {
            label: t("canvas.amount"),
            value: formatCentsCompact(invoice.amountCents),
            icon: "dollar",
            semantic: "neutral",
          },
          {
            label: t("canvas.status"),
            value: statusDisplay,
            icon: "invoice",
            semantic:
              invoice.status === "Paid"
                ? "positive"
                : invoice.status === "Overdue"
                  ? "danger"
                  : invoice.status === "Pending"
                    ? "warning"
                    : "info",
          },
          {
            label: t("canvas.versionLabel", { version: invoice.version }),
            value: `${invoice.version}`,
            icon: "clock",
            semantic: "info",
          },
        ],
      },
      {
        type: "data_table",
        id: "invoice-detail-fields",
        title: t("canvas.invoiceDetails"),
        columns: [
          { key: "field", label: t("canvas.field") },
          { key: "value", label: t("canvas.value") },
        ],
        rows: [
          {
            id: "invoiceNumber",
            field: t("canvas.invoiceNumber"),
            value: invoice.invoiceNumber,
          },
          {
            id: "accountName",
            field: t("canvas.account"),
            value: invoice.accountName,
          },
          {
            id: "issuedAt",
            field: t("canvas.issuedDate"),
            value: issuedDisplay,
          },
          { id: "dueAt", field: t("canvas.dueDate"), value: dueDisplay },
          {
            id: "description",
            field: t("canvas.description"),
            value: invoice.description,
          },
        ],
        emptyMessage: t("canvas.emptyCell"),
      },
    ],
  };
}

export function composeAccountSummarySurface(
  account: AccountRow,
  relatedInvoices: InvoiceRow[],
): CanvasDocument {
  const totalOutstanding = relatedInvoices.reduce((sum, inv) => sum + inv.amountCents, 0);
  const pending = relatedInvoices.filter((inv) => inv.status === "Pending");
  const overdue = relatedInvoices.filter((inv) => inv.status === "Overdue");

  return {
    id: nextId("account-summary"),
    requestLabel: t("canvas.inspectAccountRequest", {
      account: account.name,
    }),
    title: account.name,
    subtitle: `${account.ownerName} · ${account.plan} · ${account.status}`,
    status: "READY",
    generatedAt: generatedAt(),
    blocks: [
      {
        type: "metric_grid",
        id: "account-summary-metrics",
        columns: 3,
        metrics: [
          {
            label: t("canvas.mrr"),
            value: formatCentsCompact(account.mrrCents),
            icon: "trend",
            semantic: "neutral",
          },
          {
            label: t("canvas.pendingInvoices"),
            value: `${pending.length} / ${formatCentsCompact(
              pending.reduce((s, i) => s + i.amountCents, 0),
            )}`,
            icon: "invoice",
            semantic: "warning",
          },
          {
            label: t("canvas.overdueInvoices"),
            value: `${overdue.length} / ${formatCentsCompact(
              overdue.reduce((s, i) => s + i.amountCents, 0),
            )}`,
            icon: "clock",
            semantic: overdue.length > 0 ? "danger" : "positive",
          },
        ],
      },
      {
        type: "data_table",
        id: "account-related-invoices",
        title: t("canvas.relatedInvoices", {
          count: relatedInvoices.length,
        }),
        columns: [
          { key: "invoiceNumber", label: t("canvas.invoiceNumber") },
          {
            key: "status",
            label: t("canvas.status"),
            format: "status" as const,
          },
          {
            key: "amountCents",
            label: t("canvas.amount"),
            align: "right" as const,
            format: "currency" as const,
          },
          {
            key: "dueAt",
            label: t("canvas.dueDate"),
            format: "date" as const,
          },
        ],
        rows: relatedInvoices.map((inv) => ({
          id: inv.id,
          invoiceNumber: inv.invoiceNumber,
          status: inv.status,
          amountCents: inv.amountCents,
          dueAt: inv.dueAt.toISOString(),
        })),
        emptyMessage: t("canvas.noInvoices"),
        footer:
          totalOutstanding > 0
            ? {
                label: t("canvas.totalOutstanding"),
                value: formatCentsCompact(totalOutstanding),
              }
            : undefined,
      },
    ],
  };
}
