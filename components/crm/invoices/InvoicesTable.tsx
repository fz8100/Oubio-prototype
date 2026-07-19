"use client";

import React from "react";
import { Table } from "@/components/ui/Table";
import { StatusBadge } from "@/components/crm/StatusBadge";
import { formatCentsCompact } from "@/lib/money";
import { formatDateShort } from "@/lib/dates";
import { t } from "@/locales";
import type { InvoiceRow } from "@/lib/queries/invoices";

interface InvoicesTableProps {
  invoices: InvoiceRow[];
  onEdit: (invoice: InvoiceRow) => void;
}

export function InvoicesTable({ invoices, onEdit }: InvoicesTableProps) {
  const columns = [
    {
      id: "invoiceNumber",
      label: t("invoices.invoiceNumber"),
      cell: (row: InvoiceRow) => (
        <span className="font-medium text-text-primary">{row.invoiceNumber}</span>
      ),
    },
    {
      id: "accountName",
      label: t("invoices.account"),
      cell: (row: InvoiceRow) => row.accountName,
    },
    {
      id: "description",
      label: t("invoices.description"),
      cell: (row: InvoiceRow) => (
        <span className="max-w-[200px] truncate text-text-secondary">
          {row.description}
        </span>
      ),
    },
    {
      id: "amountCents",
      label: t("invoices.amount"),
      align: "right" as const,
      cell: (row: InvoiceRow) => formatCentsCompact(row.amountCents),
    },
    {
      id: "status",
      label: t("common.status"),
      cell: (row: InvoiceRow) => <StatusBadge status={row.status} />,
    },
    {
      id: "issuedAt",
      label: t("invoices.issued"),
      cell: (row: InvoiceRow) => formatDateShort(new Date(row.issuedAt)),
    },
    {
      id: "dueAt",
      label: t("invoices.due"),
      cell: (row: InvoiceRow) => formatDateShort(new Date(row.dueAt)),
    },
    {
      id: "updatedAt",
      label: t("invoices.lastUpdated"),
      cell: (row: InvoiceRow) => formatDateShort(new Date(row.updatedAt)),
    },
    {
      id: "actions",
      label: t("common.actions"),
      cell: (row: InvoiceRow) => (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onEdit(row);
          }}
          className="focus-visible:ring-accent/50 rounded-md px-2.5 py-1 text-[13px] font-medium text-text-secondary transition-colors hover:bg-surface-subtle hover:text-text-primary focus-visible:outline-none focus-visible:ring-2"
        >
          {t("common.edit")}
        </button>
      ),
    },
  ];

  return (
    <Table
      columns={columns}
      rows={invoices}
      getRowId={(row: InvoiceRow) => row.id}
      onRowClick={(row) => onEdit(row)}
      emptyMessage={t("invoices.noInvoices")}
    />
  );
}
