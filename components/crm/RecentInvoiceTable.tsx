"use client";

import React from "react";
import { Card } from "@/components/ui/Card";
import { Typography } from "@/components/ui/Typography";
import { Table } from "@/components/ui/Table";
import { StatusBadge } from "./StatusBadge";
import { formatCentsCompact } from "@/lib/money";
import { formatDateShort } from "@/lib/dates";
import { t } from "@/locales";
import { Button } from "@/components/ui/Button";
import { MoreHorizontal } from "lucide-react";

interface RecentInvoice {
  id: string;
  invoiceNumber: string;
  accountId: string;
  accountName: string;
  description: string;
  amountCents: number;
  status: string;
  issuedAt: Date;
  dueAt: Date;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

interface RecentInvoiceTableProps {
  invoices: RecentInvoice[];
  onRowClick?: (invoice: RecentInvoice) => void;
  highlightId?: string | null;
}

export function RecentInvoiceTable({
  invoices,
  onRowClick,
  highlightId,
}: RecentInvoiceTableProps) {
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
    {
      id: "actions",
      label: t("common.actions"),
      align: "right" as const,
      cell: (row: RecentInvoice) => (
        <Button
          variant="ghost"
          size="sm"
          className="min-w-11 px-0"
          aria-label={`${t("common.edit")} ${row.invoiceNumber}`}
          onClick={(event) => {
            event.stopPropagation();
            onRowClick?.(row);
          }}
        >
          <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
        </Button>
      ),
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
        className={
          highlightId
            ? "[&_tr[data-highlighted=true]]:bg-green-soft [&_tr[data-highlighted=true]]:transition-colors [&_tr[data-highlighted=true]]:duration-[1200ms]"
            : undefined
        }
        rowAttrs={
          highlightId
            ? (row) => ({
                "data-highlighted": row.id === highlightId ? "true" : "false",
              })
            : undefined
        }
      />
    </Card>
  );
}
