"use client";

import React, { useState, useEffect } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Typography } from "@/components/ui/Typography";
import { parseCents } from "@/lib/money";
import { t } from "@/locales";
import type { InvoiceRow } from "@/lib/queries/invoices";
import type { InvoiceUpdatePayload } from "@/hooks/useInvoices";
import { ApiError } from "@/lib/api-client";

interface EditInvoiceDialogProps {
  invoice: InvoiceRow | null;
  accounts: Array<{ id: string; name: string }>;
  open: boolean;
  onClose: () => void;
  onSave: (id: string, data: InvoiceUpdatePayload) => Promise<void>;
  onReload: (id: string) => Promise<void>;
  restoreFocusRef: React.RefObject<HTMLElement | null>;
}

const STATUS_OPTIONS = [
  { label: t("invoices.filterDraft"), value: "Draft" },
  { label: t("invoices.filterPending"), value: "Pending" },
  { label: t("invoices.filterOverdue"), value: "Overdue" },
  { label: t("invoices.filterPaid"), value: "Paid" },
];

interface FormState {
  invoiceNumber: string;
  accountId: string;
  description: string;
  amountDollars: string;
  status: string;
  issuedAt: string;
  dueAt: string;
}

interface FormErrors {
  description?: string;
  amountDollars?: string;
  accountId?: string;
  issuedAt?: string;
  dueAt?: string;
}

export function EditInvoiceDialog({
  invoice,
  accounts,
  open,
  onClose,
  onSave,
  onReload,
  restoreFocusRef,
}: EditInvoiceDialogProps) {
  const [form, setForm] = useState<FormState>({
    invoiceNumber: "",
    accountId: "",
    description: "",
    amountDollars: "",
    status: "Pending",
    issuedAt: "",
    dueAt: "",
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [hasConflict, setHasConflict] = useState(false);

  useEffect(() => {
    if (invoice && open) {
      const toDateInput = (d: Date) => {
        const date = new Date(d);
        return date.toISOString().slice(0, 10);
      };
      setForm({
        invoiceNumber: invoice.invoiceNumber,
        accountId: invoice.accountId,
        description: invoice.description,
        amountDollars: String(invoice.amountCents / 100),
        status: invoice.status,
        issuedAt: toDateInput(invoice.issuedAt),
        dueAt: toDateInput(invoice.dueAt),
      });
      setErrors({});
      setSaveError(null);
      setHasConflict(false);
    }
  }, [invoice, open]);

  const validate = (): FormErrors => {
    const errs: FormErrors = {};
    if (!form.accountId) errs.accountId = t("invoices.validationAccount");
    if (!form.description.trim()) {
      errs.description = t("invoices.validationRequired");
    } else if (form.description.trim().length > 500) {
      errs.description = t("invoices.validationDescriptionLength");
    }
    const cents = parseCents(form.amountDollars);
    if (cents === null || cents <= 0) errs.amountDollars = t("invoices.validationAmount");
    if (!form.issuedAt) errs.issuedAt = t("invoices.validationRequired");
    if (!form.dueAt) errs.dueAt = t("invoices.validationRequired");
    if (form.issuedAt && form.dueAt && form.issuedAt > form.dueAt) {
      errs.dueAt = t("invoices.validationDueDate");
    }
    return errs;
  };

  const handleSubmit = async () => {
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    if (!invoice) return;

    setSaving(true);
    setSaveError(null);
    setHasConflict(false);

    try {
      const amountCents = parseCents(form.amountDollars) ?? 0;
      await onSave(invoice.id, {
        accountId: form.accountId,
        description: form.description.trim(),
        amountCents,
        status: form.status,
        issuedAt: form.issuedAt,
        dueAt: form.dueAt,
        expectedVersion: invoice.version,
      });
      onClose();
    } catch (error) {
      setHasConflict(error instanceof ApiError && error.code === "CONFLICT");
      setSaveError(
        error instanceof Error ? error.message : t("invoices.unexpectedSaveError"),
      );
    } finally {
      setSaving(false);
    }
  };

  const update = (field: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field as keyof FormErrors]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  return (
    <Dialog
      open={open}
      onClose={saving ? () => {} : onClose}
      title={t("invoices.editInvoice")}
      closeLabel={t("common.close")}
      width="w-full max-w-[640px]"
      restoreFocusRef={restoreFocusRef}
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Input label={t("invoices.invoiceNumber")} value={form.invoiceNumber} disabled />
        <Select
          label={t("invoices.account")}
          value={form.accountId}
          onChange={(e) => update("accountId", e.target.value)}
          options={accounts.map((a) => ({ label: a.name, value: a.id }))}
          error={errors.accountId}
        />
        <div className="md:col-span-2">
          <Input
            label={t("invoices.description")}
            value={form.description}
            onChange={(e) => update("description", e.target.value)}
            error={errors.description}
          />
        </div>
        <Input
          label={t("invoices.amount")}
          value={form.amountDollars}
          onChange={(e) => update("amountDollars", e.target.value)}
          error={errors.amountDollars}
          helpText={t("invoices.amountHelp")}
        />
        <Select
          label={t("common.status")}
          value={form.status}
          onChange={(e) => update("status", e.target.value)}
          options={STATUS_OPTIONS}
        />
        <Input
          label={t("invoices.issued")}
          type="date"
          value={form.issuedAt}
          onChange={(e) => update("issuedAt", e.target.value)}
          error={errors.issuedAt}
        />
        <Input
          label={t("invoices.due")}
          type="date"
          value={form.dueAt}
          onChange={(e) => update("dueAt", e.target.value)}
          error={errors.dueAt}
        />
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
        <Typography variant="caption">
          {t("common.recordVersion")} {invoice?.version}
        </Typography>
        <div className="flex items-center gap-3">
          {saveError && (
            <div className="flex items-center gap-2">
              <Typography variant="caption" role="alert" className="text-semantic-red">
                {saveError}
              </Typography>
              {hasConflict && invoice && (
                <Button variant="ghost" size="sm" onClick={() => onReload(invoice.id)}>
                  {t("invoices.reloadRecord")}
                </Button>
              )}
            </div>
          )}
          <Button variant="secondary" size="md" onClick={onClose} disabled={saving}>
            {t("common.cancel")}
          </Button>
          <Button variant="primary" size="md" loading={saving} onClick={handleSubmit}>
            {t("invoices.saveChanges")}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
