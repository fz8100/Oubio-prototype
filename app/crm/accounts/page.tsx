"use client";

import React, { Suspense, useCallback, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Typography } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { ToastContainer, type ToastData } from "@/components/ui/Toast";
import { SearchField } from "@/components/shell/SearchField";
import { AccountsTable } from "@/components/crm/accounts/AccountsTable";
import { EditAccountDialog } from "@/components/crm/accounts/EditAccountDialog";
import { useAccounts, useUpdateAccount } from "@/hooks/useAccounts";
import { apiGet } from "@/lib/api-client";
import { accountRowSchema } from "@/lib/api-schemas";
import { t } from "@/locales";
import type { AccountRow } from "@/lib/queries/accounts";
import type { AccountUpdatePayload } from "@/hooks/useAccounts";

const STATUS_CHIPS = [
  { key: "", label: t("accounts.filterAll") },
  { key: "Active", label: t("accounts.filterActive") },
  { key: "At Risk", label: t("accounts.filterAtRisk") },
  { key: "Lead", label: t("accounts.filterLead") },
  { key: "Churned", label: t("accounts.filterChurned") },
] as const;

const VALID_STATUSES = new Set<string>(STATUS_CHIPS.map((item) => item.key));
const VALID_SORTS = new Set(["name_asc", "name_desc", "mrr_desc", "mrr_asc"]);

function CrmAccountsPageContent() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const requestedStatus = searchParams.get("status") ?? "";
  const requestedSort = searchParams.get("sort") ?? "name_asc";
  const statusFilter = VALID_STATUSES.has(requestedStatus) ? requestedStatus : "";
  const sortBy = VALID_SORTS.has(requestedSort) ? requestedSort : "name_asc";
  const search = searchParams.get("search") ?? "";
  const normalizedSearch = search.trim().replace(/\s+/g, " ");

  const [editingAccount, setEditingAccount] = useState<AccountRow | null>(null);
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
      const query = next.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const {
    data: accounts,
    isLoading,
    error,
    refetch,
  } = useAccounts({
    status: statusFilter || undefined,
    search: normalizedSearch || undefined,
    sortBy,
  });
  const updateMutation = useUpdateAccount();

  const handleEdit = useCallback((account: AccountRow) => {
    if (document.activeElement instanceof HTMLElement) {
      editTriggerRef.current = document.activeElement;
    }
    setEditingAccount(account);
    setDialogOpen(true);
  }, []);

  const handleSave = useCallback(
    async (id: string, payload: AccountUpdatePayload) => {
      await updateMutation.mutateAsync({ id, data: payload });
      setToasts([
        {
          id: "account-updated",
          message: t("accounts.saveSuccess"),
          variant: "success",
        },
      ]);
    },
    [updateMutation],
  );

  const handleReload = useCallback(async (id: string) => {
    const account = await apiGet(
      `/api/accounts/${encodeURIComponent(id)}`,
      accountRowSchema,
    );
    setEditingAccount(account);
  }, []);

  const handleClose = useCallback(() => {
    setDialogOpen(false);
    setEditingAccount(null);
  }, []);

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

  const hasFilters = Boolean(statusFilter || normalizedSearch);

  return (
    <div>
      <div className="mb-6">
        <Typography variant="page-title">{t("accounts.title")}</Typography>
        <Typography variant="body-small" className="mt-1">
          {t("accounts.accountCount", { count: accounts?.length ?? 0 })}
        </Typography>
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <SearchField
          placeholder={t("accounts.searchPlaceholder")}
          value={search}
          onChange={(value) => updateUrl({ search: value })}
          className="w-full sm:w-72"
        />
        <Select
          label={t("accounts.sortLabel")}
          value={sortBy}
          onChange={(event) => updateUrl({ sort: event.target.value })}
          className="sm:min-w-48"
          options={[
            { value: "name_asc", label: t("accounts.sortNameAsc") },
            { value: "name_desc", label: t("accounts.sortNameDesc") },
            { value: "mrr_desc", label: t("accounts.sortMrrDesc") },
            { value: "mrr_asc", label: t("accounts.sortMrrAsc") },
          ]}
        />
      </div>

      <div
        className="mb-4 flex flex-wrap items-center gap-2"
        role="group"
        aria-label={t("accounts.statusFilterLabel")}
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
            onClick={() => updateUrl({ status: "", search: "" })}
          >
            {t("common.clearFilters")}
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="animate-pulse space-y-3" aria-label={t("accounts.loading")}>
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="h-12 rounded-lg bg-surface-subtle" />
          ))}
        </div>
      ) : (
        <AccountsTable accounts={accounts ?? []} onEdit={handleEdit} />
      )}

      <EditAccountDialog
        account={editingAccount}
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

export default function CrmAccountsPage() {
  return (
    <Suspense
      fallback={
        <div className="animate-pulse space-y-3" aria-label={t("accounts.loading")}>
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="h-12 rounded-lg bg-surface-subtle" />
          ))}
        </div>
      }
    >
      <CrmAccountsPageContent />
    </Suspense>
  );
}
