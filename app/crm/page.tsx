"use client";

import React, { useState, useCallback, useRef, useEffect } from "react";
import { Typography } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { DashboardMetricGrid } from "@/components/crm/DashboardMetricGrid";
import { RevenueTrendChart } from "@/components/crm/RevenueTrendChart";
import { ReceivablesDonut } from "@/components/crm/ReceivablesDonut";
import { InvoiceStatusOverview } from "@/components/crm/InvoiceStatusOverview";
import { AttentionAccountList } from "@/components/crm/AttentionAccountList";
import { RecentInvoiceTable } from "@/components/crm/RecentInvoiceTable";
import { EditInvoiceDialog } from "@/components/crm/invoices/EditInvoiceDialog";
import { useDashboard } from "@/hooks/useDashboard";
import { useAccounts } from "@/hooks/useAccounts";
import { t } from "@/locales";
import { useUpdateInvoice, type InvoiceUpdatePayload } from "@/hooks/useInvoices";
import type { InvoiceRow } from "@/lib/queries/invoices";
import { PeriodSwitcher } from "@/components/crm/PeriodSwitcher";
import { ToastContainer, type ToastData } from "@/components/ui/Toast";
import { apiGet } from "@/lib/api-client";
import { invoiceRowSchema } from "@/lib/api-schemas";

const HIGHLIGHT_DURATION_MS = 1200;

export default function CrmDashboardPage() {
  const { data, isLoading, error, refetch } = useDashboard();
  const { data: accounts } = useAccounts({});
  const updateInvoice = useUpdateInvoice();

  const [editingInvoice, setEditingInvoice] = useState<InvoiceRow | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastData[]>([]);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const editTriggerRef = useRef<HTMLElement | null>(null);

  const flashHighlight = useCallback((invoiceId: string) => {
    setHighlightId(invoiceId);
    window.setTimeout(() => setHighlightId(null), HIGHLIGHT_DURATION_MS);
  }, []);

  useEffect(() => {
    const onUpdated = (event: Event) => {
      const custom = event as CustomEvent<{ invoiceId?: string }>;
      if (custom.detail?.invoiceId) flashHighlight(custom.detail.invoiceId);
    };
    window.addEventListener("oubio:invoice-updated", onUpdated as EventListener);
    return () =>
      window.removeEventListener("oubio:invoice-updated", onUpdated as EventListener);
  }, [flashHighlight]);

  const handleEdit = useCallback((invoice: InvoiceRow) => {
    if (document.activeElement instanceof HTMLElement) {
      editTriggerRef.current = document.activeElement;
    }
    setEditingInvoice(invoice);
    setDialogOpen(true);
  }, []);

  const handleSave = useCallback(
    async (id: string, payload: InvoiceUpdatePayload) => {
      await updateInvoice.mutateAsync({ id, data: payload });
      setToasts([
        {
          id: "dashboard-invoice-updated",
          message: t("invoices.saveSuccess"),
          variant: "success",
        },
      ]);
      flashHighlight(id);
      window.dispatchEvent(
        new CustomEvent("oubio:invoice-updated", { detail: { invoiceId: id } }),
      );
    },
    [updateInvoice, flashHighlight],
  );

  const handleReload = useCallback(async (id: string) => {
    const invoice = await apiGet(
      `/api/invoices/${encodeURIComponent(id)}`,
      invoiceRowSchema,
    );
    setEditingInvoice(invoice);
  }, []);

  const handleClose = useCallback(() => {
    setDialogOpen(false);
    setEditingInvoice(null);
  }, []);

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
        {/* Header skeleton */}
        <div className="mb-6 space-y-3">
          <div className="h-3 w-24 rounded bg-surface-subtle" />
          <div className="h-8 w-72 rounded bg-surface-subtle" />
          <div className="h-4 w-96 rounded bg-surface-subtle" />
        </div>
        {/* 4 metric card skeletons */}
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 rounded-lg bg-surface-subtle" />
          ))}
        </div>
        {/* Revenue Trend + Receivables Donut skeletons */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="h-72 rounded-lg bg-surface-subtle lg:col-span-7" />
          <div className="h-72 rounded-lg bg-surface-subtle lg:col-span-5" />
        </div>
        {/* Invoice Overview + Attention Accounts skeletons */}
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="h-40 rounded-lg bg-surface-subtle lg:col-span-8" />
          <div className="h-40 rounded-lg bg-surface-subtle lg:col-span-4" />
        </div>
        {/* Recent invoices skeleton */}
        <div className="mt-6 space-y-3">
          <div className="h-5 w-32 rounded bg-surface-subtle" />
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-10 rounded bg-surface-subtle" />
          ))}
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
        {/* Period badge — only "This month" active as required by Sprint 03 */}
        <div className="mt-3 sm:mt-0">
          <PeriodSwitcher />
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
        <RecentInvoiceTable
          invoices={recentInvoices}
          onRowClick={handleEdit}
          highlightId={highlightId}
        />
      </div>

      {/* Shared edit dialog */}
      <EditInvoiceDialog
        invoice={editingInvoice}
        accounts={accounts ?? []}
        open={dialogOpen}
        onClose={handleClose}
        onSave={handleSave}
        onReload={handleReload}
        restoreFocusRef={editTriggerRef}
      />
      <ToastContainer
        toasts={toasts}
        onDismiss={(id) =>
          setToasts((current) => current.filter((toast) => toast.id !== id))
        }
      />
    </div>
  );
}
