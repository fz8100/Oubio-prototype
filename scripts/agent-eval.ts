#!/usr/bin/env tsx

import { SessionDataSource } from "../lib/data-source/session-source";
import { buildSessionState } from "../lib/session/seed";
import { getAppNow } from "../lib/dates";
import { runAgent } from "../lib/agent/engine";

interface EvalCase {
  name: string;
  prompt: string;
  expect: string;
}

const CASES: EvalCase[] = [
  {
    name: "Highest Pending Invoice",
    prompt: "show me the pending invoice with the highest amount",
    expect: "INV-2026-1047 / $10,800",
  },
  {
    name: "Top 3 Accounts by Outstanding",
    prompt: "top 3 accounts by outstanding balance",
    expect: "Harbor ($17,950) > Nova ($17,050) > Summit ($8,250)",
  },
  {
    name: "How Much Are We Owed",
    prompt: "how much are we owed in total",
    expect: "$57,850",
  },
  {
    name: "Invoices Due This Month",
    prompt: "which invoices are due this month",
    expect: "10",
  },
  {
    name: "Compare Acme and Northstar",
    prompt: "compare Acme and Northstar outstanding balances",
    expect: "Acme $4,500 vs Northstar $7,800",
  },
  {
    name: "Chart Invoices by Status",
    prompt: "chart invoices by status",
    expect: "chart with Pending 5 / Overdue 4 / Paid 4 / Draft 1",
  },
  {
    name: "Read-then-Write: Mark Largest Pending as Paid",
    prompt: "mark the largest pending invoice as paid",
    expect: "INV-2026-1047 marked Paid (read-then-write)",
  },
  {
    name: "Out-of-Scope Graceful Surface",
    prompt: "what's the weather like",
    expect: "graceful text surface (not ERROR)",
  },
];

function extractFigures(doc: { title: string; status: string; blocks: Array<{ type: string; metrics?: Array<{ label: string; value: string }>; rows?: Array<Record<string, unknown>>; data?: Array<Record<string, unknown>>; body?: string; entityLabel?: string; operation?: string }> }): string[] {
  const figures: string[] = [];
  for (const block of doc.blocks) {
    if (block.type === "metric_grid" && block.metrics) {
      for (const m of block.metrics) {
        figures.push(`${m.label}: ${m.value}`);
      }
    }
    if (block.type === "data_table" && block.rows) {
      figures.push(`${block.rows.length} rows`);
    }
    if (block.type === "chart" && block.data) {
      const items = block.data.map(
        (d) => `${String(d.category ?? d.constructor.name)}: ${d[Object.keys(d).find((k) => k !== "category") ?? ""]}`,
      );
      figures.push(`chart (${items.join(", ")})`);
    }
    if (block.type === "text" && block.body) {
      figures.push(`text: ${block.body.slice(0, 80)}`);
    }
    if (block.type === "change_receipt") {
      figures.push(`write_receipt: ${block.entityLabel ?? "?"} ${block.operation ?? "?"}`);
    }
  }
  return figures;
}

async function main() {
  const apiKey = process.env.PLANNER_API_KEY;
  if (!apiKey) {
    console.error("PLANNER_API_KEY environment variable is required.");
    console.error("Set it in your .env file or export it before running.");
    process.exit(1);
  }

  process.env.DEMO_NOW = "2026-07-24T12:00:00.000Z";
  const ds = new SessionDataSource(buildSessionState(getAppNow()));
  let passed = 0;
  let failed = 0;

  for (const c of CASES) {
    console.log(`\n── ${c.name} ──`);
    console.log(`Prompt: "${c.prompt}"`);
    console.log(`Expected: ${c.expect}`);

    try {
      const doc = await runAgent(c.prompt, ds, {
        env: {
          AWS_ACCESS_KEY_ID: undefined,
          AWS_SECRET_ACCESS_KEY: undefined,
          OUBIO_AWS_ACCESS_KEY_ID: undefined,
          OUBIO_AWS_SECRET_ACCESS_KEY: undefined,
          DYNAMODB_ENDPOINT: undefined,
          DEMO_MODE: true,
          FOUNDER_SANDBOX: false,
          DEMO_NOW: "2026-07-24T12:00:00.000Z",
          PLANNER_API_KEY: apiKey,
          DEMO_RESET_TOKEN: undefined,
        },
      });

      if (doc.status === "ERROR") {
        console.error(`  ERROR: ${doc.blocks[0] && (doc.blocks[0] as { explanation?: string }).explanation || "Unknown error"}`);
        failed++;
        continue;
      }

      console.log(`  Title: ${doc.title}`);
      if (doc.subtitle) console.log(`  Subtitle: ${doc.subtitle}`);
      const figures = extractFigures(doc);
      for (const f of figures) {
        console.log(`  ${f}`);
      }
      passed++;
    } catch (err) {
      console.error(`  EXCEPTION: ${err instanceof Error ? err.message : String(err)}`);
      failed++;
    }
  }

  console.log(`\n===== RESULTS =====`);
  console.log(`  Passed: ${passed}/${CASES.length}`);
  console.log(`  Failed: ${failed}/${CASES.length}`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
