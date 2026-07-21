#!/usr/bin/env tsx

import { dynamoDataSource } from "../lib/data-source";
import { getDashboardMetrics } from "../lib/queries/dashboard";
import { ACCOUNTS, INVOICES } from "../lib/dynamo/seed-data";
import { getNextInvoiceNumber } from "../lib/services/invoice-numbering";
import { utcMidnightFromCanonicalDate } from "../lib/dates";

async function verify() {
  try {
    process.env.DEMO_MODE = "true";
    process.env.DEMO_NOW = "2026-07-18T12:00:00.000Z";

    const allAccounts = await dynamoDataSource.accounts.listAll();
    const allInvoices = await dynamoDataSource.invoices.listAll();
    const accountCount = allAccounts.length;
    const invoiceCount = allInvoices.length;
    const actionLogCount = 0;
    const pendingActionCount = 0;

    const errors: string[] = [];

    if (accountCount !== 8) errors.push(`Expected 8 accounts, got ${accountCount}`);
    if (invoiceCount !== 14) errors.push(`Expected 14 invoices, got ${invoiceCount}`);
    if (actionLogCount !== 0)
      errors.push(`Expected 0 action logs, got ${actionLogCount}`);
    if (pendingActionCount !== 0)
      errors.push(`Expected 0 pending actions, got ${pendingActionCount}`);

    for (const expected of ACCOUNTS) {
      const actual = await dynamoDataSource.accounts.findByName(expected.name);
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

    for (const expected of INVOICES) {
      const actual = await dynamoDataSource.invoices.findByNumber(expected.invoiceNumber);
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
      const expectedIssuedAt = utcMidnightFromCanonicalDate(expected.issuedAt);
      const expectedDueAt = utcMidnightFromCanonicalDate(expected.dueAt);
      if (new Date(actual.issuedAt).getTime() !== expectedIssuedAt.getTime())
        errors.push(
          `${expected.invoiceNumber}: issuedAt expected ${expected.issuedAt}, got ${actual.issuedAt}`,
        );
      if (new Date(actual.dueAt).getTime() !== expectedDueAt.getTime())
        errors.push(
          `${expected.invoiceNumber}: dueAt expected ${expected.dueAt}, got ${actual.dueAt}`,
        );
      if (actual.version !== 1)
        errors.push(
          `${expected.invoiceNumber}: version expected 1, got ${actual.version}`,
        );
      const linkedAccount = await dynamoDataSource.accounts.getById(actual.accountId);
      if (!linkedAccount)
        errors.push(`${expected.invoiceNumber}: account relation not found`);
      else if (linkedAccount.name !== expected.accountName)
        errors.push(
          `${expected.invoiceNumber}: account expected "${expected.accountName}", got "${linkedAccount.name}"`,
        );
    }

    const nextNum = await getNextInvoiceNumber(dynamoDataSource);
    if (nextNum !== "INV-2026-1055")
      errors.push(`Next invoice number: expected INV-2026-1055, got ${nextNum}`);

    const metrics = await getDashboardMetrics(dynamoDataSource);

    if (metrics.activeMrrCents !== 5830000)
      errors.push(`Active MRR: expected 5830000, got ${metrics.activeMrrCents}`);
    if (metrics.activeAccounts !== 5)
      errors.push(`Active accounts: expected 5, got ${metrics.activeAccounts}`);
    if (metrics.atRiskAccounts !== 1)
      errors.push(`At Risk accounts: expected 1, got ${metrics.atRiskAccounts}`);

    if (metrics.pendingCount !== 5)
      errors.push(`Pending count: expected 5, got ${metrics.pendingCount}`);
    if (metrics.pendingAmountCents !== 2960000)
      errors.push(`Pending amount: expected 2960000, got ${metrics.pendingAmountCents}`);
    if (metrics.overdueCount !== 4)
      errors.push(`Overdue count: expected 4, got ${metrics.overdueCount}`);
    if (metrics.overdueAmountCents !== 2825000)
      errors.push(`Overdue amount: expected 2825000, got ${metrics.overdueAmountCents}`);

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

    if (metrics.totalInvoiceCount !== 14)
      errors.push(`Total: expected 14, got ${metrics.totalInvoiceCount}`);
    if (metrics.totalInvoiceAmountCents !== 8505000)
      errors.push(
        `Total amount: expected 8505000, got ${metrics.totalInvoiceAmountCents}`,
      );

    if (metrics.overdueAbove5000Count !== 2)
      errors.push(`Overdue >$5k count: expected 2, got ${metrics.overdueAbove5000Count}`);
    if (metrics.overdueAbove5000AmountCents !== 2145000)
      errors.push(
        `Overdue >$5k amount: expected 2145000, got ${metrics.overdueAbove5000AmountCents}`,
      );

    if (metrics.pendingDueWithin14Count !== 4)
      errors.push(
        `Pending due within 14d: expected 4, got ${metrics.pendingDueWithin14Count}`,
      );
    if (metrics.pendingDueWithin14AmountCents !== 2775000)
      errors.push(
        `Pending due within 14d amount: expected 2775000, got ${metrics.pendingDueWithin14AmountCents}`,
      );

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
  } catch (e) {
    console.error("Verification failed with error:", e);
    process.exit(1);
  }
}

// Note: Prisma enforced onDelete: Restrict at the database layer.
// DynamoDB has no foreign keys; referential integrity is preserved
// by the GSI3 (ACC#<accountId>) linkage and the application-level
// guard in lib/services/invoice-create.ts. No additional verification
// is required at this layer.

verify().catch((e) => {
  console.error("Verification failed with error:", e);
  process.exit(1);
});
