#!/usr/bin/env tsx

import { execSync } from "child_process";
import { closeSync, existsSync, mkdirSync, openSync } from "fs";
import { dirname, isAbsolute, resolve } from "path";
import { PrismaClient } from "@prisma/client";
import { seedDatabase } from "../lib/services/seed-service";

async function reset() {
  console.log("Resetting Oubio demo data...\n");

  // Apply committed migrations first so the reset works against
  // a clean checkout or an absent database.
  console.log("Applying migrations...");
  ensureSqliteDatabaseFile();
  execSync("npx prisma migrate deploy", {
    stdio: "inherit",
    env: { ...process.env },
  });

  const prisma = new PrismaClient();

  try {
    const { accountCount, invoiceCount } = await seedDatabase(prisma);

    const pendingCount = await prisma.pendingAction.count();
    const actionLogCount = await prisma.actionLog.count();

    console.log(`\nReset complete:
  Accounts:  ${accountCount}
  Invoices:  ${invoiceCount}
  ActionLog: ${actionLogCount}
  Pending:   ${pendingCount}
`);
  } finally {
    await prisma.$disconnect();
  }
}

function ensureSqliteDatabaseFile(): void {
  const databaseUrl = process.env.DATABASE_URL ?? "file:./dev.db";
  if (!databaseUrl.startsWith("file:")) return;

  const rawPath = decodeURIComponent(
    databaseUrl.slice("file:".length).split("?")[0] ?? "",
  );
  if (!rawPath) throw new Error("DATABASE_URL must include a SQLite file path.");

  const databasePath = isAbsolute(rawPath)
    ? rawPath
    : resolve(process.cwd(), "prisma", rawPath);
  mkdirSync(dirname(databasePath), { recursive: true });
  if (!existsSync(databasePath)) closeSync(openSync(databasePath, "wx"));
}

reset().catch((e) => {
  console.error("Reset failed:", e);
  process.exit(1);
});
