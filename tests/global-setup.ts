import { closeSync, existsSync, openSync, rmSync } from "fs";
import { execFileSync } from "child_process";
import { resolve } from "path";

const TEST_DATABASE_URL = "file:./vitest.db";
const TEST_DATABASE_PATH = resolve(process.cwd(), "prisma", "vitest.db");

export default function setupDatabase() {
  if (existsSync(TEST_DATABASE_PATH)) rmSync(TEST_DATABASE_PATH);
  closeSync(openSync(TEST_DATABASE_PATH, "wx"));

  const prismaCli = resolve(process.cwd(), "node_modules", "prisma", "build", "index.js");
  execFileSync(process.execPath, [prismaCli, "migrate", "deploy"], {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
    stdio: "pipe",
  });
}
