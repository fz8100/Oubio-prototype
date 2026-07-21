import type { DataSource } from "@/lib/data-source";
import {
  getAppNow,
  startOfUtcMonth,
  startOfNextUtcMonth,
  isDueWithinDays,
} from "@/lib/dates";
import type { AccountItem } from "@/lib/dynamo/entities";

export interface DashboardMetrics {
  activeMrrCents: number;
  activeAccounts: number;
  atRiskAccounts: number;
  pendingCount: number;
  pendingAmountCents: number;
  overdueCount: number;
  overdueAmountCents: number;
  outstandingCount: number;
  outstandingAmountCents: number;
  paidCount: number;
  paidAmountCents: number;
  draftCount: number;
  draftAmountCents: number;
  totalInvoiceCount: number;
  totalInvoiceAmountCents: number;
  overdueAbove5000Count: number;
  overdueAbove5000AmountCents: number;
  pendingDueWithin14Count: number;
  pendingDueWithin14AmountCents: number;
  julyPaidCount: number;
  julyPaidAmountCents: number;
  julyOverdueCount: number;
  julyOverdueAmountCents: number;
  julyTotalAmountCents: number;
}

export async function getDashboardMetrics(ds: DataSource): Promise<DashboardMetrics> {
  const now = getAppNow();
  const monthStart = startOfUtcMonth(now);
  const nextMonthStart = startOfNextUtcMonth(now);

  const [allAccounts, allInvoices] = await Promise.all([
    ds.accounts.listAll(),
    ds.invoices.listAll(),
  ]);

  const activeAccounts = allAccounts.filter((a) => a.status === "Active");
  const atRiskAccounts = allAccounts.filter((a) => a.status === "At Risk");
  const activeMrrCents = [...activeAccounts, ...atRiskAccounts].reduce(
    (s, a) => s + a.mrrCents,
    0,
  );

  const pending = allInvoices.filter((i) => i.status === "Pending");
  const overdue = allInvoices.filter((i) => i.status === "Overdue");
  const paid = allInvoices.filter((i) => i.status === "Paid");
  const draft = allInvoices.filter((i) => i.status === "Draft");

  const sum = (arr: { amountCents: number }[]) =>
    arr.reduce((s, i) => s + i.amountCents, 0);

  const overdueAbove5000 = overdue.filter((i) => i.amountCents > 500000);
  const pendingDueWithin14 = pending.filter((i) =>
    isDueWithinDays(new Date(i.dueAt), now, 14),
  );
  const julyIssued = allInvoices.filter((i) => {
    const issued = new Date(i.issuedAt);
    return issued >= monthStart && issued < nextMonthStart;
  });
  const julyPaid = julyIssued.filter((i) => i.status === "Paid");
  const julyOverdue = julyIssued.filter((i) => i.status === "Overdue");

  return {
    activeMrrCents,
    activeAccounts: activeAccounts.length,
    atRiskAccounts: atRiskAccounts.length,
    pendingCount: pending.length,
    pendingAmountCents: sum(pending),
    overdueCount: overdue.length,
    overdueAmountCents: sum(overdue),
    outstandingCount: pending.length + overdue.length,
    outstandingAmountCents: sum(pending) + sum(overdue),
    paidCount: paid.length,
    paidAmountCents: sum(paid),
    draftCount: draft.length,
    draftAmountCents: sum(draft),
    totalInvoiceCount: allInvoices.length,
    totalInvoiceAmountCents: sum(allInvoices),
    overdueAbove5000Count: overdueAbove5000.length,
    overdueAbove5000AmountCents: sum(overdueAbove5000),
    pendingDueWithin14Count: pendingDueWithin14.length,
    pendingDueWithin14AmountCents: sum(pendingDueWithin14),
    julyPaidCount: julyPaid.length,
    julyPaidAmountCents: sum(julyPaid),
    julyOverdueCount: julyOverdue.length,
    julyOverdueAmountCents: sum(julyOverdue),
    julyTotalAmountCents: sum(julyIssued),
  };
}

export interface DashboardData {
  metrics: DashboardMetrics;
  recentInvoices: Array<{
    id: string;
    invoiceNumber: string;
    accountId: string;
    accountName: string;
    description: string;
    amountCents: number;
    status: string;
    issuedAt: Date;
    dueAt: Date;
    version: number;
    createdAt: Date;
    updatedAt: Date;
  }>;
  attentionAccounts: Array<{
    id: string;
    name: string;
    ownerName: string;
    status: string;
    outstandingAmountCents: number;
  }>;
}

export async function getDashboardData(ds: DataSource): Promise<DashboardData> {
  const [metrics, allAccounts, recentInvoices, outstandingInvoices] = await Promise.all([
    getDashboardMetrics(ds),
    ds.accounts.listAll(),
    ds.invoices.listRecent(8),
    ds.invoices.listOutstanding(),
  ]);

  const accountById = new Map<string, AccountItem>();
  for (const acc of allAccounts) accountById.set(acc.id, acc);

  const outstandingByAccount = new Map<string, number>();
  for (const inv of outstandingInvoices) {
    const current = outstandingByAccount.get(inv.accountId) ?? 0;
    outstandingByAccount.set(inv.accountId, current + inv.amountCents);
  }

  const attentionAccounts: DashboardData["attentionAccounts"] = Array.from(
    outstandingByAccount.entries(),
  )
    .map(([accountId, amountCents]) => {
      const account = accountById.get(accountId);
      if (!account) return null;
      return {
        id: accountId,
        name: account.name,
        ownerName: account.ownerName,
        status: account.status as string,
        outstandingAmountCents: amountCents,
      };
    })
    .filter(
      (value): value is NonNullable<DashboardData["attentionAccounts"][number]> =>
        value !== null,
    )
    .sort((left, right) => {
      const statusDifference =
        Number(right.status === "At Risk") - Number(left.status === "At Risk");
      if (statusDifference !== 0) return statusDifference;
      const amountDifference = right.outstandingAmountCents - left.outstandingAmountCents;
      if (amountDifference !== 0) return amountDifference;
      const nameDifference = left.name.localeCompare(right.name);
      return nameDifference !== 0 ? nameDifference : left.id.localeCompare(right.id);
    })
    .slice(0, 4);

  const recentRows: DashboardData["recentInvoices"] = await Promise.all(
    recentInvoices.map(async (inv) => {
      const account = accountById.get(inv.accountId);
      return {
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        accountId: inv.accountId,
        accountName: account?.name ?? "",
        description: inv.description,
        amountCents: inv.amountCents,
        status: inv.status,
        issuedAt: new Date(inv.issuedAt),
        dueAt: new Date(inv.dueAt),
        version: inv.version,
        createdAt: new Date(inv.createdAt),
        updatedAt: new Date(inv.updatedAt),
      };
    }),
  );

  return {
    metrics,
    recentInvoices: recentRows,
    attentionAccounts,
  };
}

export type { InvoiceItem } from "@/lib/dynamo/entities";
