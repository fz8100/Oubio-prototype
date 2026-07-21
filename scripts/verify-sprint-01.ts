#!/usr/bin/env tsx

import { spawnSync } from "child_process";

const tableName = "oubio-demo";
const commandEnvironment = {
  ...process.env,
  DYNAMODB_TABLE_NAME: tableName,
};

try {
  run("demo:reset");
  run("demo:verify");
  run("demo:reset");
  run("demo:verify");
  console.log(
    `Sprint 01 clean bootstrap and repeat-reset verification passed against ${tableName}.`,
  );
} finally {
  // The demo table is shared with the running application; no teardown needed.
}

function run(script: string): void {
  const result = spawnSync("npm", ["run", script], {
    cwd: process.cwd(),
    env: commandEnvironment,
    encoding: "utf8",
    shell: process.platform === "win32",
  });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.status !== 0) {
    throw new Error(`${script} failed with exit code ${result.status ?? "unknown"}`);
  }
}
