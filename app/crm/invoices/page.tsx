"use client";

import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Typography } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ToastContainer, type ToastData } from "@/components/ui/Toast";
import { SearchField } from "@/components/shell/SearchField";
import { InvoicesTable } from "@/components/crm/invoices/InvoicesTable";
import { EditInvoiceDialog } from "@/components/crm/invoices/EditInvoiceDialog";
import { useInvoices, useUpdateInvoice } from "@/hooks/useInvoices";
import { useAccounts } from "@/hooks/useAccounts";
import { apiGet } from "@/lib/api-client";
import { invoiceRowSchema } from "@/lib/api-schemas";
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
] as const;
const VALID_STATUSES = new Set<string>(STATUS_CHIPS.map((item) => item.key));

function InvoicesPageContent() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const requestedStatus = searchParams.get("status") ?? "";
  const statusFilter = VALID_STATUSES.has(requestedStatus) ? requestedStatus : "";
  const search = searchParams.get("search") ?? "";
  const normalizedSearch = search.trim().replace(/\s+/g, " ");
  const dateFrom = searchParams.get("from") ?? "";
  const dateTo = searchParams.get("to") ?? "";

  const [editingInvoice, setEditingInvoice] = useState<InvoiceRow | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastData[]>([]);
  const editTriggerRef = useRef<HTMLElement | null>(null);

  const updateUrl = useCallback(
    (updates: Record<string, string>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      if (!VALID_STATUSES.has(next.get("status") ?? "")) next.delete("status");
      const query = next.toString();
      router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  useEffect(() => {
    if (requestedStatus && !VALID_STATUSES.has(requestedStatus)) {
      const next = new URLSearchParams(searchParams.toString());
      next.delete("status");
      const query = next.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    }
  }, [pathname, requestedStatus, router, searchParams]);

  const {
    data: invoices,
    isLoading,
    error,
    refetch,
  } = useInvoices({
    status: statusFilter || undefined,
    search: normalizedSearch || undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  });
  const { data: accounts } = useAccounts({});
  const updateMutation = useUpdateInvoice();

  const handleEdit = useCallback((invoice: InvoiceRow) => {
    if (document.activeElement instanceof HTMLElement) {
      editTriggerRef.current = document.activeElement;
    }
    setEditingInvoice(invoice);
    setDialogOpen(true);
  }, []);

  const handleSave = useCallback(
    async (id: string, payload: InvoiceUpdatePayload) => {
      await updateMutation.mutateAsync({ id, data: payload });
      setToasts([
        {
          id: "invoice-updated",
          message: t("invoices.saveSuccess"),
          variant: "success",
        },
      ]);
    },
    [updateMutation],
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

  const amountSummary = useMemo(() => {
    if (!invoices?.length) return "";
    return t("invoices.filterSummary", {
      count: invoices.length,
      total: formatCentsCompact(sumCents(invoices.map((invoice) => invoice.amountCents))),
    });
  }, [invoices]);

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <Typography variant="card-title" className="mb-2">
          {t("common.error")}
        </Typography>
        <Typography variant="body-small" className="mb-4">
          {error.message}
        </Typography>
        <Button variant="primary" size="sm" onClick={() => refetch()}>
          {t("common.retry")}
        </Button>
      </div>
    );
  }

  const hasFilters = Boolean(statusFilter || normalizedSearch || dateFrom || dateTo);

  return (
    <div>
      <div className="mb-6">
        <Typography variant="page-title">{t("invoices.title")}</Typography>
        <Typography variant="body-small" className="mt-1">
          {t("invoices.invoiceCount", { count: invoices?.length ?? 0 })}
        </Typography>
      </div>

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <SearchField
          placeholder={t("invoices.searchPlaceholder")}
          value={search}
          onChange={(value) => updateUrl({ search: value })}
          className="w-full lg:w-72"
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            type="date"
            label={t("invoices.dateFilterFrom")}
            value={dateFrom}
            onChange={(event) => updateUrl({ from: event.target.value })}
          />
          <Input
            type="date"
            label={t("invoices.dateFilterTo")}
            value={dateTo}
            min={dateFrom || undefined}
            onChange={(event) => updateUrl({ to: event.target.value })}
          />
        </div>
      </div>

      <div
        className="mb-4 flex flex-wrap items-center gap-2"
        role="group"
        aria-label={t("invoices.statusFilterLabel")}
      >
        {STATUS_CHIPS.map((chip) => {
          const isActive = statusFilter === chip.key;
          return (
            <Button
              key={chip.key}
              variant={isActive ? "primary" : "secondary"}
              size="sm"
              className="rounded-full"
              onClick={() => updateUrl({ status: chip.key })}
              aria-pressed={isActive}
            >
              {chip.label}
            </Button>
          );
        })}
        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => updateUrl({ status: "", search: "", from: "", to: "" })}
          >
            {t("common.clearFilters")}
          </Button>
        )}
      </div>

      {amountSummary && (
        <Typography variant="body-small" className="mb-3">
          {amountSummary}
        </Typography>
      )}

      {isLoading ? (
        <div className="animate-pulse space-y-3" aria-label={t("invoices.loading")}>
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="h-12 rounded-lg bg-surface-subtle" />
          ))}
        </div>
      ) : (
        <InvoicesTable invoices={invoices ?? []} onEdit={handleEdit} />
      )}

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

export default function CrmInvoicesPage() {
  return (
    <Suspense
      fallback={
        <div className="animate-pulse space-y-3" aria-label={t("invoices.loading")}>
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="h-12 rounded-lg bg-surface-subtle" />
          ))}
        </div>
      }
    >
      <InvoicesPageContent />
    </Suspense>
  );
}
