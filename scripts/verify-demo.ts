#!/usr/bin/env tsx

import { PrismaClient } from "@prisma/client";
import { getDashboardMetrics } from "../lib/queries/dashboard";

async function verify() {
  const prisma = new PrismaClient();

  try {
    process.env.DEMO_MODE = "true";
    process.env.DEMO_NOW = "2026-07-18T12:00:00.000Z";

    const accountCount = await prisma.account.count();
    const invoiceCount = await prisma.invoice.count();
    const actionLogCount = await prisma.actionLog.count();
    const pendingActionCount = await prisma.pendingAction.count();

    const errors: string[] = [];

    // S01-032
    if (accountCount !== 8) errors.push(`Expected 8 accounts, got ${accountCount}`);
    if (invoiceCount !== 14) errors.push(`Expected 14 invoices, got ${invoiceCount}`);
    if (actionLogCount !== 0)
      errors.push(`Expected 0 action logs, got ${actionLogCount}`);
    if (pendingActionCount !== 0)
      errors.push(`Expected 0 pending actions, got ${pendingActionCount}`);

    const metrics = await getDashboardMetrics();

    // S01-033
    if (metrics.activeMrrCents !== 5830000)
      errors.push(`Active MRR: expected 5830000, got ${metrics.activeMrrCents}`);
    if (metrics.activeAccounts !== 5)
      errors.push(`Active accounts: expected 5, got ${metrics.activeAccounts}`);
    if (metrics.atRiskAccounts !== 1)
      errors.push(`At Risk accounts: expected 1, got ${metrics.atRiskAccounts}`);

    // S01-034
    if (metrics.pendingCount !== 5)
      errors.push(`Pending count: expected 5, got ${metrics.pendingCount}`);
    if (metrics.pendingAmountCents !== 2960000)
      errors.push(`Pending amount: expected 2960000, got ${metrics.pendingAmountCents}`);
    if (metrics.overdueCount !== 4)
      errors.push(`Overdue count: expected 4, got ${metrics.overdueCount}`);
    if (metrics.overdueAmountCents !== 2825000)
      errors.push(`Overdue amount: expected 2825000, got ${metrics.overdueAmountCents}`);

    // S01-035
    if (metrics.outstandingCount !== 9)
      errors.push(`Outstanding count: expected 9, got ${metrics.outstandingCount}`);
    if (metrics.outstandingAmountCents !== 5785000)
      errors.push(
        `Outstanding amount: expected 5785000, got ${metrics.outstandingAmountCents}`,
      );
    if (metrics.paidCount !== 4)
      errors.push(`Paid count: expected 4, got ${metrics.paidCount}`);
    if (metrics.paidAmountCents !== 2530000)
      errors.push(`Paid amount: expected 2530000, got ${metrics.paidAmountCents}`);
    if (metrics.draftCount !== 1)
      errors.push(`Draft count: expected 1, got ${metrics.draftCount}`);
    if (metrics.draftAmountCents !== 190000)
      errors.push(`Draft amount: expected 190000, got ${metrics.draftAmountCents}`);

    // S01-036
    if (metrics.totalInvoiceCount !== 14)
      errors.push(`Total invoice count: expected 14, got ${metrics.totalInvoiceCount}`);
    if (metrics.totalInvoiceAmountCents !== 8505000)
      errors.push(
        `Total invoice amount: expected 8505000, got ${metrics.totalInvoiceAmountCents}`,
      );

    // S01-037
    if (metrics.overdueAbove5000Count !== 2)
      errors.push(`Overdue >$5k count: expected 2, got ${metrics.overdueAbove5000Count}`);
    if (metrics.overdueAbove5000AmountCents !== 2145000)
      errors.push(
        `Overdue >$5k amount: expected 2145000, got ${metrics.overdueAbove5000AmountCents}`,
      );

    // S01-038
    if (metrics.pendingDueWithin14Count !== 4)
      errors.push(
        `Pending due within 14d: expected 4, got ${metrics.pendingDueWithin14Count}`,
      );
    if (metrics.pendingDueWithin14AmountCents !== 2775000)
      errors.push(
        `Pending due within 14d amount: expected 2775000, got ${metrics.pendingDueWithin14AmountCents}`,
      );

    // S01-039
    if (metrics.julyPaidCount !== 1)
      errors.push(`July Paid count: expected 1, got ${metrics.julyPaidCount}`);
    if (metrics.julyPaidAmountCents !== 560000)
      errors.push(
        `July Paid amount: expected 560000, got ${metrics.julyPaidAmountCents}`,
      );
    if (metrics.julyOverdueCount !== 2)
      errors.push(`July Overdue count: expected 2, got ${metrics.julyOverdueCount}`);
    if (metrics.julyOverdueAmountCents !== 1970000)
      errors.push(
        `July Overdue amount: expected 1970000, got ${metrics.julyOverdueAmountCents}`,
      );
    if (metrics.julyTotalAmountCents !== 5680000)
      errors.push(`July total: expected 5680000, got ${metrics.julyTotalAmountCents}`);

    // July overdue percentage
    const julyOverduePercent =
      metrics.julyTotalAmountCents > 0
        ? Math.round(
            (metrics.julyOverdueAmountCents / metrics.julyTotalAmountCents) * 1000,
          ) / 10
        : 0;
    if (julyOverduePercent !== 34.7)
      errors.push(`July overdue percentage: expected 34.7%, got ${julyOverduePercent}%`);

    // S01-040
    const inv1047 = await prisma.invoice.findUnique({
      where: { invoiceNumber: "INV-2026-1047" },
    });
    if (!inv1047) errors.push("INV-2026-1047 not found");
    else {
      if (inv1047.status !== "Pending")
        errors.push(`INV-2026-1047 status: expected Pending, got ${inv1047.status}`);
      if (inv1047.version !== 1)
        errors.push(`INV-2026-1047 version: expected 1, got ${inv1047.version}`);
    }

    const inv1052 = await prisma.invoice.findUnique({
      where: { invoiceNumber: "INV-2026-1052" },
    });
    if (!inv1052) errors.push("INV-2026-1052 not found");
    else {
      if (inv1052.version !== 1)
        errors.push(`INV-2026-1052 version: expected 1, got ${inv1052.version}`);
    }

    if (errors.length === 0) {
      console.log("All verification checks passed.\n");
      console.log(`  Accounts:         ${accountCount}`);
      console.log(`  Invoices:         ${invoiceCount}`);
      console.log(`  Action logs:      ${actionLogCount}`);
      console.log(`  Pending actions:  ${pendingActionCount}`);
      console.log(
        `  Active MRR:       $${(metrics.activeMrrCents / 100).toLocaleString()}`,
      );
      console.log(
        `  Overdue >$5k:     ${metrics.overdueAbove5000Count} / $${(metrics.overdueAbove5000AmountCents / 100).toLocaleString()}`,
      );
      console.log(
        `  July total:       $${(metrics.julyTotalAmountCents / 100).toLocaleString()}`,
      );
      console.log(`  July overdue %:   ${julyOverduePercent}%`);
      process.exit(0);
    } else {
      console.error("Verification FAILED:\n");
      for (const err of errors) {
        console.error(`  ✗ ${err}`);
      }
      process.exit(1);
    }
  } finally {
    await prisma.$disconnect();
  }
}

verify().catch((e) => {
  console.error("Verification failed with error:", e);
  process.exit(1);
});
