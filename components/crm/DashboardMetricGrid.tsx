"use client";

import React from "react";
import { MetricCard } from "./MetricCard";
import { formatCentsCompact } from "@/lib/money";
import { t } from "@/locales";
import type { DashboardMetrics } from "@/lib/queries/dashboard";

interface DashboardMetricGridProps {
  metrics: DashboardMetrics;
}

export function DashboardMetricGrid({ metrics }: DashboardMetricGridProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <MetricCard
        label={t("crmDashboard.mrr")}
        value={formatCentsCompact(metrics.activeMrrCents)}
        supportingText={t("crmDashboard.comparison")}
        icon="trend"
        semantic="positive"
      />
      <MetricCard
        label={t("crmDashboard.outstandingReceivables")}
        value={formatCentsCompact(metrics.outstandingAmountCents)}
        supportingText={t("crmDashboard.invoiceCount", {
          count: metrics.outstandingCount,
        })}
        icon="invoice"
        semantic="info"
      />
      <MetricCard
        label={t("crmDashboard.overdueInvoices")}
        value={formatCentsCompact(metrics.overdueAmountCents)}
        supportingText={t("crmDashboard.invoiceCount", {
          count: metrics.overdueCount,
        })}
        icon="clock"
        semantic="danger"
      />
      <MetricCard
        label={t("crmDashboard.activeAccounts")}
        value={String(metrics.activeAccounts)}
        supportingText={t("crmDashboard.atRiskCount", {
          count: metrics.atRiskAccounts,
        })}
        icon="account"
        semantic="positive"
      />
    </div>
  );
}
