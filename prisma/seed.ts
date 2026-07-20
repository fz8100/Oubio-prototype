import { PrismaClient } from "@prisma/client";
import { seedDatabase } from "../lib/services/seed-service";

const prisma = new PrismaClient();

async function seed() {
  console.log("Seeding Oubio demo data...\n");

  const { accountCount, invoiceCount } = await seedDatabase(prisma);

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
