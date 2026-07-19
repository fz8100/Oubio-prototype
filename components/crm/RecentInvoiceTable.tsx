"use client";

import React from "react";
import { Card } from "@/components/ui/Card";
import { Typography } from "@/components/ui/Typography";
import { Table } from "@/components/ui/Table";
import { StatusBadge } from "./StatusBadge";
import { formatCentsCompact } from "@/lib/money";
import { formatDateShort } from "@/lib/dates";
import { t } from "@/locales";

interface RecentInvoice {
  id: string;
  invoiceNumber: string;
  accountName: string;
  amountCents: number;
  status: string;
  dueAt: Date;
  updatedAt: Date;
}

interface RecentInvoiceTableProps {
  invoices: RecentInvoice[];
  onRowClick?: (invoice: RecentInvoice) => void;
}

export function RecentInvoiceTable({ invoices, onRowClick }: RecentInvoiceTableProps) {
  const columns = [
    {
      id: "invoiceNumber",
      label: t("invoices.invoiceNumber"),
      cell: (row: RecentInvoice) => row.invoiceNumber,
    },
    {
      id: "accountName",
      label: t("invoices.account"),
      cell: (row: RecentInvoice) => row.accountName,
    },
    {
      id: "amountCents",
      label: t("invoices.amount"),
      align: "right" as const,
      cell: (row: RecentInvoice) => formatCentsCompact(row.amountCents),
    },
    {
      id: "status",
      label: t("common.status"),
      cell: (row: RecentInvoice) => <StatusBadge status={row.status} />,
    },
    {
      id: "dueAt",
      label: t("invoices.due"),
      cell: (row: RecentInvoice) => formatDateShort(new Date(row.dueAt)),
    },
    {
      id: "updatedAt",
      label: t("invoices.lastUpdated"),
      cell: (row: RecentInvoice) => formatDateShort(new Date(row.updatedAt)),
    },
  ];

  return (
    <Card padding="md" className="mt-6">
      <div className="mb-4 flex items-center justify-between">
        <Typography variant="card-title">{t("crmDashboard.recentInvoices")}</Typography>
      </div>
      <Table
        columns={columns}
        rows={invoices}
        getRowId={(row: RecentInvoice) => row.id}
        onRowClick={onRowClick}
        emptyMessage={t("invoices.noInvoices")}
      />
    </Card>
  );
}
