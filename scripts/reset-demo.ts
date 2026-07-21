#!/usr/bin/env tsx

import { seedDatabase } from "../lib/services/seed-service";

async function reset() {
  console.log("Resetting Oubio demo data...\n");

  const { accountCount, invoiceCount } = await seedDatabase();

  console.log(`\nReset complete:
  Accounts:  ${accountCount}
  Invoices:  ${invoiceCount}
`);
}

reset().catch((e) => {
  console.error("Reset failed:", e);
  process.exit(1);
});
