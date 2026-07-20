import { prisma } from "@/lib/db";
import {
  getAppNow,
  startOfUtcMonth,
  startOfNextUtcMonth,
  isDueWithinDays,
} from "@/lib/dates";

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

export async function getDashboardMetrics(): Promise<DashboardMetrics> {
  const now = getAppNow();
  const monthStart = startOfUtcMonth(now);
  const nextMonthStart = startOfNextUtcMonth(now);

  const [allAccounts, allInvoices] = await Promise.all([
    prisma.account.findMany(),
    prisma.invoice.findMany({ include: { account: true } }),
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
  const pendingDueWithin14 = pending.filter((i) => isDueWithinDays(i.dueAt, now, 14));
  const julyIssued = allInvoices.filter(
    (i) => i.issuedAt >= monthStart && i.issuedAt < nextMonthStart,
  );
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

export async function getDashboardData(): Promise<DashboardData> {
  const [metrics, allAccounts, recentInvoices, outstandingInvoices] = await Promise.all([
    getDashboardMetrics(),
    prisma.account.findMany(),
    prisma.invoice.findMany({
      include: { account: { select: { name: true } } },
      orderBy: [{ updatedAt: "desc" }, { invoiceNumber: "desc" }],
      take: 8,
    }),
    prisma.invoice.findMany({
      where: { status: { in: ["Pending", "Overdue"] } },
    }),
  ]);

  const outstandingByAccount = new Map<string, number>();
  for (const inv of outstandingInvoices) {
    const current = outstandingByAccount.get(inv.accountId) ?? 0;
    outstandingByAccount.set(inv.accountId, current + inv.amountCents);
  }

  const attentionAccounts = Array.from(outstandingByAccount.entries())
    .map(([accountId, amountCents]) => {
      const account = allAccounts.find((a) => a.id === accountId);
      return account
        ? {
            id: accountId,
            name: account.name,
            ownerName: account.ownerName,
            status: account.status,
            outstandingAmountCents: amountCents,
          }
        : null;
    })
    .filter((a): a is NonNullable<typeof a> => a !== null)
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

  return {
    metrics,
    recentInvoices: recentInvoices.map((inv) => ({
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      accountId: inv.accountId,
      accountName: inv.account.name,
      description: inv.description,
      amountCents: inv.amountCents,
      status: inv.status,
      issuedAt: inv.issuedAt,
      dueAt: inv.dueAt,
      version: inv.version,
      createdAt: inv.createdAt,
      updatedAt: inv.updatedAt,
    })),
    attentionAccounts,
  };
}
