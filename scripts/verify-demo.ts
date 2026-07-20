#!/usr/bin/env tsx

import { Prisma, PrismaClient } from "@prisma/client";
import { getDashboardMetrics } from "../lib/queries/dashboard";
import { ACCOUNTS, INVOICES } from "../prisma/seed-data";
import { getNextInvoiceNumber } from "../lib/services/invoice-numbering";
import { utcMidnightFromCanonicalDate } from "../lib/dates";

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

    // ── S01-032: Counts ──────────────────────────
    if (accountCount !== 8) errors.push(`Expected 8 accounts, got ${accountCount}`);
    if (invoiceCount !== 14) errors.push(`Expected 14 invoices, got ${invoiceCount}`);
    if (actionLogCount !== 0)
      errors.push(`Expected 0 action logs, got ${actionLogCount}`);
    if (pendingActionCount !== 0)
      errors.push(`Expected 0 pending actions, got ${pendingActionCount}`);

    // ── S01-009/024: Exact account field verification ──
    for (const expected of ACCOUNTS) {
      const actual = await prisma.account.findFirst({ where: { name: expected.name } });
      if (!actual) {
        errors.push(`Account "${expected.name}" not found`);
        continue;
      }
      if (actual.industry !== expected.industry)
        errors.push(
          `${expected.name}: industry expected "${expected.industry}", got "${actual.industry}"`,
        );
      if (actual.ownerName !== expected.ownerName)
        errors.push(
          `${expected.name}: owner expected "${expected.ownerName}", got "${actual.ownerName}"`,
        );
      if (actual.status !== expected.status)
        errors.push(
          `${expected.name}: status expected "${expected.status}", got "${actual.status}"`,
        );
      if (actual.plan !== expected.plan)
        errors.push(
          `${expected.name}: plan expected "${expected.plan}", got "${actual.plan}"`,
        );
      if (actual.mrrCents !== expected.mrrCents)
        errors.push(
          `${expected.name}: mrrCents expected ${expected.mrrCents}, got ${actual.mrrCents}`,
        );
      if (actual.contactName !== expected.contactName)
        errors.push(
          `${expected.name}: contact expected "${expected.contactName}", got "${actual.contactName}"`,
        );
      if (actual.contactEmail !== expected.contactEmail)
        errors.push(
          `${expected.name}: email expected "${expected.contactEmail}", got "${actual.contactEmail}"`,
        );
      if (actual.version !== 1)
        errors.push(`${expected.name}: version expected 1, got ${actual.version}`);
    }

    // ── S01-024: Exact invoice field verification ──
    for (const expected of INVOICES) {
      const actual = await prisma.invoice.findUnique({
        where: { invoiceNumber: expected.invoiceNumber },
      });
      if (!actual) {
        errors.push(`Invoice ${expected.invoiceNumber} not found`);
        continue;
      }
      if (actual.amountCents !== expected.amountCents)
        errors.push(
          `${expected.invoiceNumber}: amount expected ${expected.amountCents}, got ${actual.amountCents}`,
        );
      if (actual.status !== expected.status)
        errors.push(
          `${expected.invoiceNumber}: status expected "${expected.status}", got "${actual.status}"`,
        );
      if (actual.description !== expected.description)
        errors.push(
          `${expected.invoiceNumber}: description expected "${expected.description}", got "${actual.description}"`,
        );
      // Exact date comparison against fixture
      const expectedIssuedAt = utcMidnightFromCanonicalDate(expected.issuedAt);
      const expectedDueAt = utcMidnightFromCanonicalDate(expected.dueAt);
      if (actual.issuedAt.getTime() !== expectedIssuedAt.getTime())
        errors.push(
          `${expected.invoiceNumber}: issuedAt expected ${expected.issuedAt}, got ${actual.issuedAt.toISOString()}`,
        );
      if (actual.dueAt.getTime() !== expectedDueAt.getTime())
        errors.push(
          `${expected.invoiceNumber}: dueAt expected ${expected.dueAt}, got ${actual.dueAt.toISOString()}`,
        );
      if (actual.version !== 1)
        errors.push(
          `${expected.invoiceNumber}: version expected 1, got ${actual.version}`,
        );
      // Verify the account relation exists
      const linkedAccount = await prisma.account.findUnique({
        where: { id: actual.accountId },
      });
      if (!linkedAccount)
        errors.push(`${expected.invoiceNumber}: account relation not found`);
      else if (linkedAccount.name !== expected.accountName)
        errors.push(
          `${expected.invoiceNumber}: account expected "${expected.accountName}", got "${linkedAccount.name}"`,
        );
    }

    // ── S01-041: First generated number after seed is 1055 ──
    const nextNum = await getNextInvoiceNumber(prisma);
    if (nextNum !== "INV-2026-1055")
      errors.push(`Next invoice number: expected INV-2026-1055, got ${nextNum}`);

    // ── Dashboard metrics (existing checks consolidated) ──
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
      errors.push(`Total: expected 14, got ${metrics.totalInvoiceCount}`);
    if (metrics.totalInvoiceAmountCents !== 8505000)
      errors.push(
        `Total amount: expected 8505000, got ${metrics.totalInvoiceAmountCents}`,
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

    const julyOverduePercent =
      metrics.julyTotalAmountCents > 0
        ? Math.round(
            (metrics.julyOverdueAmountCents / metrics.julyTotalAmountCents) * 1000,
          ) / 10
        : 0;
    if (julyOverduePercent !== 34.7)
      errors.push(`July overdue %: expected 34.7, got ${julyOverduePercent}`);

    // ── Relation restrict test ──────────────────
    await testRelationRestriction(prisma, errors);

    if (errors.length === 0) {
      console.log("All verification checks passed.\n");
      console.log(`  Accounts:         ${accountCount}`);
      console.log(`  Invoices:         ${invoiceCount}`);
      console.log(`  Action logs:      ${actionLogCount}`);
      console.log(`  Pending actions:  ${pendingActionCount}`);
      console.log(`  Next invoice:     ${nextNum}`);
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
    } else {
      console.error("Verification FAILED:\n");
      for (const err of errors) console.error(`  ✗ ${err}`);
      process.exit(1);
    }
  } finally {
    await prisma.$disconnect();
  }
}

async function testRelationRestriction(prisma: PrismaClient, errors: string[]) {
  const acme = await prisma.account.findFirst({ where: { name: "Acme Robotics" } });
  if (!acme) {
    errors.push("RELATION: Acme not found");
    return;
  }

  const invoiceCountBefore = await prisma.invoice.count();

  try {
    await prisma.account.delete({ where: { id: acme.id } });
    errors.push(
      "RELATION: deleting an account with invoices should have thrown (onDelete: Restrict)",
    );
  } catch (error: unknown) {
    if (
      !(error instanceof Prisma.PrismaClientKnownRequestError) ||
      error.code !== "P2003"
    ) {
      errors.push("RELATION: expected Prisma P2003 foreign-key restriction");
    }
    // Expected — Restrict prevents deletion when invoices reference this account
  }

  if ((await prisma.invoice.count()) !== invoiceCountBefore) {
    errors.push("RELATION: invoice records changed during restriction check");
  }
  if (!(await prisma.account.findUnique({ where: { id: acme.id } }))) {
    errors.push("RELATION: account was removed despite Restrict");
  }
}

verify().catch((e) => {
  console.error("Verification failed with error:", e);
  process.exit(1);
});
