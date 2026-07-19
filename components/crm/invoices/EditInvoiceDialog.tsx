"use client";

import React, { useState, useEffect } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Typography } from "@/components/ui/Typography";
import { t } from "@/locales";
import type { InvoiceRow } from "@/lib/queries/invoices";
import type { InvoiceUpdatePayload } from "@/hooks/useInvoices";

interface EditInvoiceDialogProps {
  invoice: InvoiceRow | null;
  accounts: Array<{ id: string; name: string }>;
  open: boolean;
  onClose: () => void;
  onSave: (id: string, data: InvoiceUpdatePayload) => Promise<void>;
}

const STATUS_OPTIONS = [
  { label: "Draft", value: "Draft" },
  { label: "Pending", value: "Pending" },
  { label: "Overdue", value: "Overdue" },
  { label: "Paid", value: "Paid" },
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
  issuedAt?: string;
  dueAt?: string;
}

export function EditInvoiceDialog({
  invoice,
  accounts,
  open,
  onClose,
  onSave,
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

  useEffect(() => {
    if (invoice && open) {
      const toDateInput = (d: Date) => {
        const date = new Date(d);
        return date.toISOString().slice(0, 10);
      };
      setForm({
        invoiceNumber: invoice.invoiceNumber,
        accountId: accounts.find((a) => a.name === invoice.accountName)?.id ?? "",
        description: invoice.description,
        amountDollars: (invoice.amountCents / 100).toFixed(0),
        status: invoice.status,
        issuedAt: toDateInput(invoice.issuedAt),
        dueAt: toDateInput(invoice.dueAt),
      });
      setErrors({});
      setSaveError(null);
    }
  }, [invoice, open, accounts]);

  const validate = (): FormErrors => {
    const errs: FormErrors = {};
    if (!form.description.trim()) errs.description = "Required";
    const amt = Number(form.amountDollars.replace(/[$,]/g, ""));
    if (isNaN(amt) || amt <= 0) errs.amountDollars = "Must be a positive number";
    if (!form.issuedAt) errs.issuedAt = "Required";
    if (!form.dueAt) errs.dueAt = "Required";
    if (form.issuedAt && form.dueAt && form.issuedAt > form.dueAt) {
      errs.dueAt = "Due date must be on or after issue date";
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

    try {
      const amountCents = Math.round(
        Number(form.amountDollars.replace(/[$,]/g, "")) * 100,
      );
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
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "An unexpected error occurred");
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
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Input label={t("invoices.invoiceNumber")} value={form.invoiceNumber} disabled />
        <Select
          label={t("invoices.account")}
          value={form.accountId}
          onChange={(e) => update("accountId", e.target.value)}
          options={accounts.map((a) => ({ label: a.name, value: a.id }))}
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
          helpText="Enter dollar amount (e.g. 10800)"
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
            <Typography variant="caption" className="text-semantic-red">
              {saveError}
            </Typography>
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
