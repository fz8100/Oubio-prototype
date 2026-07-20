#!/usr/bin/env tsx

import { existsSync, rmSync } from "fs";
import { randomUUID } from "crypto";
import { dirname, resolve } from "path";
import { spawnSync } from "child_process";

const databaseName = `sprint-01-${randomUUID()}.db`;
const databasePath = resolve(process.cwd(), "prisma", databaseName);
const databaseUrl = `file:./${databaseName}`;
const npmCli = resolve(
  dirname(process.execPath),
  "node_modules",
  "npm",
  "bin",
  "npm-cli.js",
);
const commandEnvironment = { ...process.env, DATABASE_URL: databaseUrl };

try {
  if (existsSync(databasePath)) rmSync(databasePath);
  run("demo:reset");
  run("demo:verify");
  run("demo:reset");
  run("demo:verify");
  console.log("Sprint 01 clean bootstrap and repeat-reset verification passed.");
} finally {
  for (const suffix of ["", "-journal", "-shm", "-wal"]) {
    const target = `${databasePath}${suffix}`;
    if (existsSync(target)) rmSync(target);
  }
}

function run(script: string): void {
  const result = spawnSync(process.execPath, [npmCli, "run", script], {
    cwd: process.cwd(),
    env: commandEnvironment,
    encoding: "utf8",
  });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.status !== 0) {
    throw new Error(`${script} failed with exit code ${result.status ?? "unknown"}`);
  }
}
