"use client";

import React from "react";
import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Typography } from "@/components/ui/Typography";
import { StatusBadge } from "./StatusBadge";
import { formatCentsCompact } from "@/lib/money";
import { t } from "@/locales";
import type { DashboardMetrics } from "@/lib/queries/dashboard";

interface InvoiceStatusOverviewProps {
  metrics: DashboardMetrics;
}

interface StatusRow {
  status: string;
  count: number;
  amountCents: number;
  color: string;
  href: string;
}

export function InvoiceStatusOverview({ metrics }: InvoiceStatusOverviewProps) {
  const rows: StatusRow[] = [
    {
      status: "Pending",
      count: metrics.pendingCount,
      amountCents: metrics.pendingAmountCents,
      color: "var(--blue)",
      href: "/crm/invoices?status=Pending",
    },
    {
      status: "Overdue",
      count: metrics.overdueCount,
      amountCents: metrics.overdueAmountCents,
      color: "var(--red)",
      href: "/crm/invoices?status=Overdue",
    },
    {
      status: "Paid",
      count: metrics.paidCount,
      amountCents: metrics.paidAmountCents,
      color: "var(--green)",
      href: "/crm/invoices?status=Paid",
    },
    {
      status: "Draft",
      count: metrics.draftCount,
      amountCents: metrics.draftAmountCents,
      color: "var(--text-tertiary)",
      href: "/crm/invoices?status=Draft",
    },
  ];

  const maxAmount = Math.max(...rows.map((r) => r.amountCents), 1);

  return (
    <Card padding="md">
      <Typography variant="card-title" className="mb-4">
        {t("crmDashboard.invoiceOverview")}
      </Typography>
      <div className="flex flex-col gap-3">
        {rows.map((row) => (
          <Link
            key={row.status}
            href={row.href}
            className="focus-visible:ring-accent/50 group rounded-md p-2 transition-colors hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2"
          >
            <div className="mb-1.5 flex items-center justify-between">
              <StatusBadge status={row.status} />
              <div className="flex items-center gap-3">
                <Typography variant="body" as="span" className="font-medium">
                  {row.count}
                </Typography>
                <Typography variant="caption" as="span">
                  {formatCentsCompact(row.amountCents)}
                </Typography>
              </div>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
              <div
                className="h-full rounded-full transition-all duration-300 group-hover:opacity-80"
                style={{
                  width: `${Math.max((row.amountCents / maxAmount) * 100, 2)}%`,
                  backgroundColor: row.color,
                }}
              />
            </div>
          </Link>
        ))}
      </div>
    </Card>
  );
}
