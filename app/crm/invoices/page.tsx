"use client";

import React, { useState, useCallback, useMemo, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Typography } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { SearchField } from "@/components/shell/SearchField";
import { InvoicesTable } from "@/components/crm/invoices/InvoicesTable";
import { EditInvoiceDialog } from "@/components/crm/invoices/EditInvoiceDialog";
import { useInvoices, useUpdateInvoice } from "@/hooks/useInvoices";
import { useAccounts } from "@/hooks/useAccounts";
import { formatCentsCompact, sumCents } from "@/lib/money";
import { t } from "@/locales";
import type { InvoiceRow } from "@/lib/queries/invoices";
import type { InvoiceUpdatePayload } from "@/hooks/useInvoices";

const STATUS_CHIPS = [
  { key: "", label: t("invoices.filterAll") },
  { key: "Draft", label: t("invoices.filterDraft") },
  { key: "Pending", label: t("invoices.filterPending") },
  { key: "Overdue", label: t("invoices.filterOverdue") },
  { key: "Paid", label: t("invoices.filterPaid") },
];

function InvoicesPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const urlStatus = searchParams.get("status") ?? "";

  const [statusFilter, setStatusFilter] = useState(
    ["Draft", "Pending", "Overdue", "Paid"].includes(urlStatus) ? urlStatus : "",
  );
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [editingInvoice, setEditingInvoice] = useState<InvoiceRow | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const {
    data: invoices,
    isLoading,
    error,
    refetch,
  } = useInvoices({
    status: statusFilter || undefined,
    search: search || undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  });

  const { data: accounts } = useAccounts({});
  const updateMutation = useUpdateInvoice();

  const handleEdit = useCallback((inv: InvoiceRow) => {
    setEditingInvoice(inv);
    setDialogOpen(true);
  }, []);

  const handleSave = useCallback(
    async (id: string, payload: InvoiceUpdatePayload) => {
      await updateMutation.mutateAsync({ id, data: payload });
    },
    [updateMutation],
  );

  // Sync URL status param to filter state on navigation
  React.useEffect(() => {
    if (["Draft", "Pending", "Overdue", "Paid"].includes(urlStatus)) {
      setStatusFilter(urlStatus);
    }
  }, [urlStatus]);

  const handleClose = useCallback(() => {
    setDialogOpen(false);
    setEditingInvoice(null);
  }, []);

  const amountSummary = useMemo(() => {
    if (!invoices || invoices.length === 0) return "";
    const total = sumCents(invoices.map((i) => i.amountCents));
    return t("invoices.filterSummary", {
      count: invoices.length,
      total: formatCentsCompact(total),
    });
  }, [invoices]);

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

  const clearFilters = () => {
    setStatusFilter("");
    setSearch("");
    setDateFrom("");
    setDateTo("");
  };

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Typography variant="page-title">{t("invoices.title")}</Typography>
          <Typography variant="body-small" className="mt-1">
            {t("invoices.invoiceCount", { count: invoices?.length ?? 0 })}
          </Typography>
        </div>
      </div>

      {/* Search + date filters */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <SearchField
          placeholder={t("invoices.searchPlaceholder")}
          value={search}
          onChange={setSearch}
          className="w-full sm:w-64"
        />
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="focus:ring-accent/50 rounded-md border border-border bg-surface px-3 py-2 text-[13px] text-text-primary focus:outline-none focus:ring-2"
            aria-label={t("invoices.dateFilter")}
          />
          <span className="text-text-tertiary">—</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="focus:ring-accent/50 rounded-md border border-border bg-surface px-3 py-2 text-[13px] text-text-primary focus:outline-none focus:ring-2"
            aria-label={t("invoices.dateFilter")}
          />
          {(dateFrom || dateTo) && (
            <button
              onClick={() => {
                setDateFrom("");
                setDateTo("");
              }}
              className="text-[13px] text-text-tertiary underline hover:text-text-primary"
            >
              {t("common.clear")}
            </button>
          )}
        </div>
      </div>

      {/* Status chips */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {STATUS_CHIPS.map((chip) => {
          const isActive = statusFilter === chip.key;
          return (
            <button
              key={chip.key}
              onClick={() => {
                setStatusFilter(chip.key);
                router.replace("/crm/invoices");
              }}
              className={`focus-visible:ring-accent/50 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 ${
                isActive
                  ? "bg-accent text-white"
                  : "bg-surface text-text-secondary hover:bg-surface-subtle hover:text-text-primary"
              }`}
              aria-pressed={isActive ? true : undefined}
            >
              {chip.label}
            </button>
          );
        })}
        {(statusFilter || search || dateFrom || dateTo) && (
          <button
            onClick={clearFilters}
            className="text-[13px] font-medium text-text-tertiary underline hover:text-text-primary"
          >
            {t("common.clearFilters")}
          </button>
        )}
      </div>

      {/* Amount summary */}
      {invoices && invoices.length > 0 && (
        <Typography variant="body-small" className="mb-3">
          {amountSummary}
        </Typography>
      )}

      {/* Table */}
      {isLoading ? (
        <div className="animate-pulse space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-12 rounded-lg bg-surface-subtle" />
          ))}
        </div>
      ) : (
        <InvoicesTable invoices={invoices ?? []} onEdit={handleEdit} />
      )}

      {/* Edit dialog */}
      <EditInvoiceDialog
        invoice={editingInvoice}
        accounts={accounts ?? []}
        open={dialogOpen}
        onClose={handleClose}
        onSave={handleSave}
      />
    </div>
  );
}

export default function CrmInvoicesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-24">
          <Typography variant="body-small">{t("common.loading")}</Typography>
        </div>
      }
    >
      <InvoicesPageContent />
    </Suspense>
  );
}
