#!/usr/bin/env tsx

import { seedDatabase } from "../lib/services/seed-service";

async function seed() {
  console.log("Seeding Oubio demo data...\n");

  const { accountCount, invoiceCount } = await seedDatabase();

  console.log(`\nSeed complete: ${accountCount} accounts, ${invoiceCount} invoices`);
}

seed().catch((e) => {
  console.error("Seed failed:", e);
  process.exit(1);
});
