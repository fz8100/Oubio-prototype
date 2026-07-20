"use client";

import React, { useState, useEffect } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Typography } from "@/components/ui/Typography";
import { parseCents } from "@/lib/money";
import { t } from "@/locales";
import type { AccountRow } from "@/lib/queries/accounts";
import type { AccountUpdatePayload } from "@/hooks/useAccounts";
import { ApiError } from "@/lib/api-client";

interface EditAccountDialogProps {
  account: AccountRow | null;
  open: boolean;
  onClose: () => void;
  onSave: (id: string, data: AccountUpdatePayload) => Promise<void>;
  onReload: (id: string) => Promise<void>;
  restoreFocusRef: React.RefObject<HTMLElement | null>;
}

const STATUS_OPTIONS = [
  { label: t("accounts.filterLead"), value: "Lead" },
  { label: t("accounts.filterActive"), value: "Active" },
  { label: t("accounts.filterAtRisk"), value: "At Risk" },
  { label: t("accounts.filterChurned"), value: "Churned" },
];

const PLAN_OPTIONS = [
  { label: t("accounts.planStarter"), value: "Starter" },
  { label: t("accounts.planGrowth"), value: "Growth" },
  { label: t("accounts.planScale"), value: "Scale" },
];

interface FormState {
  name: string;
  industry: string;
  ownerName: string;
  status: string;
  plan: string;
  mrrDollars: string;
  contactName: string;
  contactEmail: string;
}

interface FormErrors {
  name?: string;
  industry?: string;
  ownerName?: string;
  contactName?: string;
  contactEmail?: string;
  mrrDollars?: string;
}

export function EditAccountDialog({
  account,
  open,
  onClose,
  onSave,
  onReload,
  restoreFocusRef,
}: EditAccountDialogProps) {
  const [form, setForm] = useState<FormState>({
    name: "",
    industry: "",
    ownerName: "",
    status: "Active",
    plan: "Growth",
    mrrDollars: "",
    contactName: "",
    contactEmail: "",
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [hasConflict, setHasConflict] = useState(false);

  useEffect(() => {
    if (account && open) {
      const mrrDollars = (account.mrrCents / 100).toFixed(0);
      setForm({
        name: account.name,
        industry: account.industry,
        ownerName: account.ownerName,
        status: account.status,
        plan: account.plan,
        mrrDollars,
        contactName: account.contactName,
        contactEmail: account.contactEmail,
      });
      setErrors({});
      setSaveError(null);
      setHasConflict(false);
    }
  }, [account, open]);

  const validate = (): FormErrors => {
    const errs: FormErrors = {};
    if (!form.name.trim()) errs.name = t("accounts.validationRequired");
    if (!form.industry.trim()) errs.industry = t("accounts.validationRequired");
    if (!form.ownerName.trim()) errs.ownerName = t("accounts.validationRequired");
    if (!form.contactName.trim()) errs.contactName = t("accounts.validationRequired");
    if (!form.contactEmail.trim()) {
      errs.contactEmail = t("accounts.validationRequired");
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.contactEmail)) {
      errs.contactEmail = t("accounts.validationEmail");
    }
    const mrr = parseCents(form.mrrDollars);
    if (mrr === null || mrr < 0) {
      errs.mrrDollars = t("accounts.validationMrr");
    }
    return errs;
  };

  const handleSubmit = async () => {
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    if (!account) return;

    setSaving(true);
    setSaveError(null);
    setHasConflict(false);

    try {
      const mrrCents = parseCents(form.mrrDollars) ?? 0;
      await onSave(account.id, {
        name: form.name.trim(),
        industry: form.industry.trim(),
        ownerName: form.ownerName.trim(),
        status: form.status,
        plan: form.plan,
        mrrCents,
        contactName: form.contactName.trim(),
        contactEmail: form.contactEmail.trim(),
        expectedVersion: account.version,
      });
      onClose();
    } catch (error) {
      setHasConflict(error instanceof ApiError && error.code === "CONFLICT");
      setSaveError(
        error instanceof Error ? error.message : t("accounts.unexpectedSaveError"),
      );
    } finally {
      setSaving(false);
    }
  };

  const updateField = (field: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field as keyof FormErrors]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  return (
    <Dialog
      open={open}
      onClose={saving ? () => {} : onClose}
      title={t("accounts.editAccount")}
      closeLabel={t("common.close")}
      width="w-full max-w-[640px]"
      restoreFocusRef={restoreFocusRef}
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Input
          label={t("accounts.accountName")}
          value={form.name}
          onChange={(e) => updateField("name", e.target.value)}
          error={errors.name}
        />
        <Input
          label={t("accounts.industry")}
          value={form.industry}
          onChange={(e) => updateField("industry", e.target.value)}
          error={errors.industry}
        />
        <Input
          label={t("accounts.owner")}
          value={form.ownerName}
          onChange={(e) => updateField("ownerName", e.target.value)}
          error={errors.ownerName}
        />
        <Select
          label={t("common.status")}
          value={form.status}
          onChange={(e) => updateField("status", e.target.value)}
          options={STATUS_OPTIONS}
        />
        <Select
          label={t("accounts.plan")}
          value={form.plan}
          onChange={(e) => updateField("plan", e.target.value)}
          options={PLAN_OPTIONS}
        />
        <Input
          label={t("accounts.mrr")}
          value={form.mrrDollars}
          onChange={(e) => updateField("mrrDollars", e.target.value)}
          error={errors.mrrDollars}
          helpText={t("accounts.mrrHelp")}
        />
        <Input
          label={t("accounts.primaryContact")}
          value={form.contactName}
          onChange={(e) => updateField("contactName", e.target.value)}
          error={errors.contactName}
        />
        <Input
          label={t("accounts.contactEmail")}
          type="email"
          value={form.contactEmail}
          onChange={(e) => updateField("contactEmail", e.target.value)}
          error={errors.contactEmail}
        />
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
        <Typography variant="caption">
          {t("common.recordVersion")} {account?.version}
        </Typography>
        <div className="flex items-center gap-3">
          {saveError && (
            <div className="flex items-center gap-2">
              <Typography variant="caption" role="alert" className="text-semantic-red">
                {saveError}
              </Typography>
              {hasConflict && account && (
                <Button variant="ghost" size="sm" onClick={() => onReload(account.id)}>
                  {t("accounts.reloadRecord")}
                </Button>
              )}
            </div>
          )}
          <Button variant="secondary" size="md" onClick={onClose} disabled={saving}>
            {t("common.cancel")}
          </Button>
          <Button variant="primary" size="md" loading={saving} onClick={handleSubmit}>
            {t("accounts.saveChanges")}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
