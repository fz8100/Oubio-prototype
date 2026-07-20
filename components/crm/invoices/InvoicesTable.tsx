"use client";

import React from "react";
import { Table } from "@/components/ui/Table";
import { StatusBadge } from "@/components/crm/StatusBadge";
import { formatCentsCompact } from "@/lib/money";
import { formatDateShort } from "@/lib/dates";
import { t } from "@/locales";
import type { InvoiceRow } from "@/lib/queries/invoices";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";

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
        <Typography variant="body" as="span" className="font-medium">
          {row.invoiceNumber}
        </Typography>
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
        <Typography variant="body-small" as="span" className="max-w-[200px] truncate">
          {row.description}
        </Typography>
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
        <Button
          variant="ghost"
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            onEdit(row);
          }}
          aria-label={`${t("common.edit")} ${row.invoiceNumber}`}
        >
          {t("common.edit")}
        </Button>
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
