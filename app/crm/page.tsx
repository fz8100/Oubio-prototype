"use client";

import React from "react";
import { Typography } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { DashboardMetricGrid } from "@/components/crm/DashboardMetricGrid";
import { RevenueTrendChart } from "@/components/crm/RevenueTrendChart";
import { ReceivablesDonut } from "@/components/crm/ReceivablesDonut";
import { InvoiceStatusOverview } from "@/components/crm/InvoiceStatusOverview";
import { AttentionAccountList } from "@/components/crm/AttentionAccountList";
import { RecentInvoiceTable } from "@/components/crm/RecentInvoiceTable";
import { useDashboard } from "@/hooks/useDashboard";
import { t } from "@/locales";

export default function CrmDashboardPage() {
  const { data, isLoading, error, refetch } = useDashboard();

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <Typography variant="card-title" className="mb-2">
          {t("common.error")}
        </Typography>
        <Typography variant="body-small" className="mb-4">
          {(error as Error).message}
        </Typography>
        <Button variant="primary" size="sm" onClick={() => refetch()}>
          {t("common.retry")}
        </Button>
      </div>
    );
  }

  if (isLoading || !data) {
    return (
      <div className="animate-pulse">
        <div className="mb-6 space-y-3">
          <div className="h-4 w-24 rounded bg-surface-subtle" />
          <div className="h-8 w-72 rounded bg-surface-subtle" />
          <div className="h-4 w-96 rounded bg-surface-subtle" />
        </div>
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 rounded-lg bg-surface-subtle" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="col-span-7 h-72 rounded-lg bg-surface-subtle lg:col-span-7" />
          <div className="col-span-5 h-72 rounded-lg bg-surface-subtle lg:col-span-5" />
        </div>
      </div>
    );
  }

  const { metrics, recentInvoices, attentionAccounts } = data;

  return (
    <div>
      {/* Page header */}
      <div className="mb-6 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Typography variant="caption" className="mb-0.5">
            {t("crmDashboard.eyebrow")}
          </Typography>
          <Typography variant="page-title">{t("crmDashboard.title")}</Typography>
          <Typography variant="body-small" className="mt-1">
            {t("crmDashboard.subtitle")}
          </Typography>
        </div>
        <div className="mt-3 flex items-center gap-1 rounded-lg border border-border bg-surface p-0.5 sm:mt-0">
          {[
            { key: "thisMonth", label: t("crmDashboard.periodThisMonth") },
            { key: "lastMonth", label: t("crmDashboard.periodLastMonth") },
            { key: "lastQuarter", label: t("crmDashboard.periodLastQuarter") },
          ].map((period) => (
            <button
              key={period.key}
              className={`rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors ${
                period.key === "thisMonth"
                  ? "bg-accent text-white"
                  : "text-text-secondary hover:text-text-primary"
              }`}
              aria-pressed={period.key === "thisMonth" ? true : undefined}
              disabled={period.key !== "thisMonth"}
            >
              {period.label}
            </button>
          ))}
        </div>
      </div>

      {/* Metric cards */}
      <DashboardMetricGrid metrics={metrics} />

      {/* Dashboard grid */}
      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <RevenueTrendChart />
        </div>
        <div className="lg:col-span-5">
          <ReceivablesDonut metrics={metrics} />
        </div>

        <div className="lg:col-span-8">
          <InvoiceStatusOverview metrics={metrics} />
        </div>
        <div className="lg:col-span-4">
          <AttentionAccountList accounts={attentionAccounts} />
        </div>
      </div>

      {/* Recent invoices table */}
      <div className="mb-6">
        <RecentInvoiceTable invoices={recentInvoices} />
      </div>
    </div>
  );
}
