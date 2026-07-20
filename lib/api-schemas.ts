import { z } from "zod";

const serializedDateSchema = z
  .string()
  .datetime({ offset: true })
  .transform((value) => new Date(value));

export const accountRowSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    industry: z.string().min(1),
    ownerName: z.string().min(1),
    status: z.enum(["Lead", "Active", "At Risk", "Churned"]),
    plan: z.enum(["Starter", "Growth", "Scale"]),
    mrrCents: z.number().int().safe().nonnegative(),
    contactName: z.string().min(1),
    contactEmail: z.string().email(),
    version: z.number().int().positive(),
    openInvoiceCount: z.number().int().safe().nonnegative(),
    openInvoiceAmountCents: z.number().int().safe().nonnegative(),
    updatedAt: serializedDateSchema,
  })
  .strict();

export const accountRowsSchema = z.array(accountRowSchema);

export const invoiceRowSchema = z
  .object({
    id: z.string().min(1),
    invoiceNumber: z.string().min(1),
    accountId: z.string().min(1),
    accountName: z.string().min(1),
    amountCents: z.number().int().safe().positive(),
    status: z.enum(["Draft", "Pending", "Overdue", "Paid"]),
    issuedAt: serializedDateSchema,
    dueAt: serializedDateSchema,
    description: z.string().min(1),
    version: z.number().int().positive(),
    createdAt: serializedDateSchema,
    updatedAt: serializedDateSchema,
  })
  .strict();

export const invoiceRowsSchema = z.array(invoiceRowSchema);

const dashboardMetricsSchema = z
  .object({
    activeMrrCents: z.number().int().safe().nonnegative(),
    activeAccounts: z.number().int().safe().nonnegative(),
    atRiskAccounts: z.number().int().safe().nonnegative(),
    pendingCount: z.number().int().safe().nonnegative(),
    pendingAmountCents: z.number().int().safe().nonnegative(),
    overdueCount: z.number().int().safe().nonnegative(),
    overdueAmountCents: z.number().int().safe().nonnegative(),
    outstandingCount: z.number().int().safe().nonnegative(),
    outstandingAmountCents: z.number().int().safe().nonnegative(),
    paidCount: z.number().int().safe().nonnegative(),
    paidAmountCents: z.number().int().safe().nonnegative(),
    draftCount: z.number().int().safe().nonnegative(),
    draftAmountCents: z.number().int().safe().nonnegative(),
    totalInvoiceCount: z.number().int().safe().nonnegative(),
    totalInvoiceAmountCents: z.number().int().safe().nonnegative(),
    overdueAbove5000Count: z.number().int().safe().nonnegative(),
    overdueAbove5000AmountCents: z.number().int().safe().nonnegative(),
    pendingDueWithin14Count: z.number().int().safe().nonnegative(),
    pendingDueWithin14AmountCents: z.number().int().safe().nonnegative(),
    julyPaidCount: z.number().int().safe().nonnegative(),
    julyPaidAmountCents: z.number().int().safe().nonnegative(),
    julyOverdueCount: z.number().int().safe().nonnegative(),
    julyOverdueAmountCents: z.number().int().safe().nonnegative(),
    julyTotalAmountCents: z.number().int().safe().nonnegative(),
  })
  .strict();

const attentionAccountSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    ownerName: z.string().min(1),
    status: z.enum(["Lead", "Active", "At Risk", "Churned"]),
    outstandingAmountCents: z.number().int().safe().nonnegative(),
  })
  .strict();

export const dashboardDataSchema = z
  .object({
    metrics: dashboardMetricsSchema,
    recentInvoices: invoiceRowsSchema,
    attentionAccounts: z.array(attentionAccountSchema),
  })
  .strict();
