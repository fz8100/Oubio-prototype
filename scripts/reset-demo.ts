#!/usr/bin/env tsx

import { PrismaClient } from "@prisma/client";

async function reset() {
  console.log("Resetting Oubio demo data...\n");

  const prisma = new PrismaClient();

  try {
    // Clear audit and pending data
    await prisma.pendingAction.deleteMany();
    await prisma.actionLog.deleteMany();
    await prisma.invoice.deleteMany();
    await prisma.account.deleteMany();

    // Import seed data
    const { ACCOUNTS, INVOICES } = await import("../prisma/seed-data");

    // Seed accounts
    const accountMap = new Map<string, string>();
    for (const acc of ACCOUNTS) {
      const created = await prisma.account.create({ data: acc });
      accountMap.set(created.name, created.id);
    }

    // Seed invoices
    for (const inv of INVOICES) {
      const accountId = accountMap.get(inv.accountName);
      if (!accountId) {
        console.error(`  ERROR: Account not found for invoice ${inv.invoiceNumber}`);
        continue;
      }
      await prisma.invoice.create({
        data: {
          invoiceNumber: inv.invoiceNumber,
          accountId,
          amountCents: inv.amountCents,
          status: inv.status,
          issuedAt: new Date(inv.issuedAt),
          dueAt: new Date(inv.dueAt),
          description: inv.description,
        },
      });
    }

    const accountCount = await prisma.account.count();
    const invoiceCount = await prisma.invoice.count();
    const pendingCount = await prisma.pendingAction.count();
    const actionLogCount = await prisma.actionLog.count();

    console.log(`Reset complete:
  Accounts:  ${accountCount}
  Invoices:  ${invoiceCount}
  ActionLog: ${actionLogCount}
  Pending:   ${pendingCount}
`);
  } finally {
    await prisma.$disconnect();
  }
}

reset().catch((e) => {
  console.error("Reset failed:", e);
  process.exit(1);
});
