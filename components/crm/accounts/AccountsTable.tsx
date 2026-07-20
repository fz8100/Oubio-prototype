"use client";

import React from "react";
import { Table } from "@/components/ui/Table";
import { StatusBadge } from "@/components/crm/StatusBadge";
import { Badge } from "@/components/ui/Badge";
import { formatCentsCompact } from "@/lib/money";
import { formatDateShort } from "@/lib/dates";
import { t } from "@/locales";
import type { AccountRow } from "@/lib/queries/accounts";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";

interface AccountsTableProps {
  accounts: AccountRow[];
  onEdit: (account: AccountRow) => void;
}

export function AccountsTable({ accounts, onEdit }: AccountsTableProps) {
  const columns = [
    {
      id: "name",
      label: t("accounts.accountName"),
      cell: (row: AccountRow) => (
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[12px] font-medium text-accent">
            {row.name.charAt(0)}
          </div>
          <div className="flex flex-col">
            <Typography variant="body" as="span" className="font-medium">
              {row.name}
            </Typography>
            <Typography variant="caption" as="span">
              {row.contactEmail}
            </Typography>
          </div>
        </div>
      ),
    },
    {
      id: "industry",
      label: t("accounts.industry"),
      cell: (row: AccountRow) => row.industry,
    },
    {
      id: "ownerName",
      label: t("accounts.owner"),
      cell: (row: AccountRow) => row.ownerName,
    },
    {
      id: "status",
      label: t("common.status"),
      cell: (row: AccountRow) => <StatusBadge status={row.status} />,
    },
    {
      id: "plan",
      label: t("accounts.plan"),
      cell: (row: AccountRow) => <Badge variant="neutral">{row.plan}</Badge>,
    },
    {
      id: "mrrCents",
      label: t("accounts.mrr"),
      align: "right" as const,
      cell: (row: AccountRow) => formatCentsCompact(row.mrrCents),
    },
    {
      id: "openInvoiceCount",
      label: t("accounts.openInvoices"),
      align: "right" as const,
      cell: (row: AccountRow) => String(row.openInvoiceCount),
    },
    {
      id: "updatedAt",
      label: t("invoices.lastUpdated"),
      cell: (row: AccountRow) => formatDateShort(new Date(row.updatedAt)),
    },
    {
      id: "actions",
      label: t("common.actions"),
      cell: (row: AccountRow) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            onEdit(row);
          }}
          aria-label={`${t("common.edit")} ${row.name}`}
        >
          {t("common.edit")}
        </Button>
      ),
    },
  ];

  return (
    <Table
      columns={columns}
      rows={accounts}
      getRowId={(row: AccountRow) => row.id}
      onRowClick={(row) => onEdit(row)}
      emptyMessage={t("accounts.noAccounts")}
    />
  );
}
