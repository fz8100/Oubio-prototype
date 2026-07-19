"use client";

import React, { useState, useCallback } from "react";
import { Typography } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { SearchField } from "@/components/shell/SearchField";
import { AccountsTable } from "@/components/crm/accounts/AccountsTable";
import { EditAccountDialog } from "@/components/crm/accounts/EditAccountDialog";
import { useAccounts, useUpdateAccount } from "@/hooks/useAccounts";
import { t } from "@/locales";
import type { AccountRow } from "@/lib/queries/accounts";
import type { AccountUpdatePayload } from "@/hooks/useAccounts";

const STATUS_CHIPS = [
  { key: "", label: t("accounts.filterAll") },
  { key: "Active", label: t("accounts.filterActive") },
  { key: "At Risk", label: t("accounts.filterAtRisk") },
  { key: "Lead", label: t("accounts.filterLead") },
  { key: "Churned", label: t("accounts.filterChurned") },
];

export default function CrmAccountsPage() {
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [editingAccount, setEditingAccount] = useState<AccountRow | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [sortBy, setSortBy] = useState("name_asc");

  const {
    data: accounts,
    isLoading,
    error,
    refetch,
  } = useAccounts({
    status: statusFilter || undefined,
    search: search || undefined,
    sortBy,
  });

  const updateMutation = useUpdateAccount();

  const handleEdit = useCallback((account: AccountRow) => {
    setEditingAccount(account);
    setDialogOpen(true);
  }, []);

  const handleSave = useCallback(
    async (id: string, payload: AccountUpdatePayload) => {
      await updateMutation.mutateAsync({ id, data: payload });
    },
    [updateMutation],
  );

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
          {(error as Error).message}
        </Typography>
        <Button variant="primary" size="sm" onClick={() => refetch()}>
          {t("common.retry")}
        </Button>
      </div>
    );
  }

  return (
    <div>
      {/* Page header */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Typography variant="page-title">{t("accounts.title")}</Typography>
          <Typography variant="body-small" className="mt-1">
            {t("accounts.accountCount", { count: accounts?.length ?? 0 })}
          </Typography>
        </div>
      </div>

      {/* Search and sort */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchField
          placeholder={t("accounts.searchPlaceholder")}
          value={search}
          onChange={setSearch}
          className="w-full sm:w-64"
        />
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="focus:ring-accent/50 rounded-md border border-border bg-surface px-3 py-2 text-[13px] text-text-primary transition-colors focus:outline-none focus:ring-2"
          aria-label="Sort accounts"
        >
          <option value="name_asc">Name (A-Z)</option>
          <option value="name_desc">Name (Z-A)</option>
          <option value="mrr_desc">MRR (High-Low)</option>
          <option value="mrr_asc">MRR (Low-High)</option>
        </select>
      </div>

      {/* Status chips */}
      <div className="mb-4 flex flex-wrap gap-2">
        {STATUS_CHIPS.map((chip) => {
          const isActive = statusFilter === chip.key;
          return (
            <button
              key={chip.key}
              onClick={() => {
                setStatusFilter(chip.key);
                setSearch("");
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
        {statusFilter && (
          <button
            onClick={() => setStatusFilter("")}
            className="rounded-full px-3.5 py-1.5 text-[13px] font-medium text-text-tertiary underline transition-colors hover:text-text-primary"
          >
            {t("common.clear")}
          </button>
        )}
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="animate-pulse space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-12 rounded-lg bg-surface-subtle" />
          ))}
        </div>
      ) : (
        <AccountsTable accounts={accounts ?? []} onEdit={handleEdit} />
      )}

      {/* Edit dialog */}
      <EditAccountDialog
        account={editingAccount}
        open={dialogOpen}
        onClose={handleClose}
        onSave={handleSave}
      />
    </div>
  );
}
