"use client";

import React from "react";
import { Card } from "@/components/ui/Card";
import { Typography } from "@/components/ui/Typography";
import { Badge } from "@/components/ui/Badge";
import { formatCentsCompact } from "@/lib/money";
import { t } from "@/locales";

interface AttentionAccount {
  id: string;
  name: string;
  ownerName: string;
  status: string;
  outstandingAmountCents: number;
}

interface AttentionAccountListProps {
  accounts: AttentionAccount[];
}

const statusVariant: Record<
  string,
  "positive" | "warning" | "danger" | "info" | "neutral"
> = {
  Active: "positive",
  "At Risk": "warning",
  Lead: "neutral",
};

export function AttentionAccountList({ accounts }: AttentionAccountListProps) {
  if (accounts.length === 0) {
    return (
      <Card padding="md">
        <Typography variant="card-title" className="mb-4">
          {t("crmDashboard.accountsNeedingAttention")}
        </Typography>
        <Typography variant="body-small" className="py-4 text-center text-text-tertiary">
          {t("common.noResults")}
        </Typography>
      </Card>
    );
  }

  return (
    <Card padding="md">
      <Typography variant="card-title" className="mb-4">
        {t("crmDashboard.accountsNeedingAttention")}
      </Typography>
      <div className="flex flex-col gap-3">
        {accounts.map((acc) => (
          <div
            key={acc.id}
            className="flex items-center justify-between rounded-md p-2 transition-colors hover:bg-surface-subtle"
          >
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <div className="flex items-center gap-2">
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[10px] font-medium text-accent">
                  {acc.name.charAt(0)}
                </div>
                <Typography variant="body" className="truncate">
                  {acc.name}
                </Typography>
              </div>
              <div className="flex items-center gap-2 pl-8">
                <Typography variant="caption">{acc.ownerName}</Typography>
                <Badge
                  variant={statusVariant[acc.status] ?? "neutral"}
                  className="text-[10px]"
                >
                  {acc.status}
                </Badge>
              </div>
            </div>
            <div className="ml-3 text-right">
              <Typography variant="body" className="font-medium">
                {formatCentsCompact(acc.outstandingAmountCents)}
              </Typography>
              <Typography variant="caption">{t("common.outstanding")}</Typography>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
