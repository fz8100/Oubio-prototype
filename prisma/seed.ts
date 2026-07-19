import { PrismaClient } from "@prisma/client";
import { ACCOUNTS, INVOICES } from "./seed-data";

const prisma = new PrismaClient();

async function seed() {
  console.log("Seeding Oubio demo data...\n");

  // Clear existing data
  await prisma.pendingAction.deleteMany();
  await prisma.actionLog.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.account.deleteMany();

  // Seed accounts
  const accountMap = new Map<string, string>();
  for (const acc of ACCOUNTS) {
    const created = await prisma.account.create({ data: acc });
    accountMap.set(created.name, created.id);
    console.log(`  Account: ${created.name}`);
  }

  // Seed invoices
  for (const inv of INVOICES) {
    const accountId = accountMap.get(inv.accountName);
    if (!accountId) {
      console.error(`  ERROR: No account for invoice ${inv.invoiceNumber}`);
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
    console.log(`  Invoice: ${inv.invoiceNumber}`);
  }

  const accountCount = await prisma.account.count();
  const invoiceCount = await prisma.invoice.count();
  console.log(`\nSeed complete: ${accountCount} accounts, ${invoiceCount} invoices`);
}

seed()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
