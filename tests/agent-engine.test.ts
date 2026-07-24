import { describe, it, expect, vi } from "vitest";
import { SessionDataSource } from "@/lib/data-source/session-source";
import { buildSessionState } from "@/lib/session/seed";
import { getAppNow } from "@/lib/dates";
import { runAgent } from "@/lib/agent/engine";
import type { Env } from "@/lib/env";
function createDs(): SessionDataSource {
  return new SessionDataSource(buildSessionState(getAppNow()));
}

function mockFetch(responses: Array<Record<string, unknown>>) {
  let callIndex = 0;
  return vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => {
    const idx = callIndex++;
    if (idx >= responses.length) {
      return new Response(
        JSON.stringify({ choices: [{ message: { content: "", tool_calls: [] } }] }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    return new Response(JSON.stringify(responses[idx]), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as unknown as typeof fetch;
}

function mockEnv(): Env {
  return {
    AWS_ACCESS_KEY_ID: undefined,
    AWS_SECRET_ACCESS_KEY: undefined,
    OUBIO_AWS_ACCESS_KEY_ID: undefined,
    OUBIO_AWS_SECRET_ACCESS_KEY: undefined,
    DYNAMODB_ENDPOINT: undefined,
    DEMO_MODE: true,
    FOUNDER_SANDBOX: false,
    DEMO_NOW: "2026-07-24T12:00:00.000Z",
    PLANNER_API_KEY: "test-mock-key",
    DEMO_RESET_TOKEN: undefined,
  };
}

function stubChoice(content: string, toolCalls: Array<{ name: string; args: Record<string, unknown> }>) {
  return {
    choices: [
      {
        message: {
          content,
          tool_calls: toolCalls.map((tc, i) => ({
            id: `call_${i}`,
            type: "function",
            function: {
              name: tc.name,
              arguments: JSON.stringify(tc.args),
            },
          })),
        },
      },
    ],
  };
}

describe("agent engine — mocked tool sequences", () => {
  it("highest-pending flow: query_invoices → render with metric", async () => {
    const ds = createDs();
    const fetchMock = mockFetch([
      stubChoice("Looking for highest pending", [
        {
          name: "query_invoices",
          args: {
            statuses: ["Pending"],
            sortBy: "amount",
            sortDir: "desc",
            limit: 1,
          },
        },
      ]),
      stubChoice("Rendering result", [
        {
          name: "render",
          args: {
            title: "Highest Pending Invoice",
            blocks: [
              {
                kind: "metrics",
                items: [
                  {
                    label: "Highest Pending",
                    source: {
                      invoiceNumber: "INV-2026-1047",
                      field: "amountCents",
                    },
                  },
                ],
              },
            ],
          },
        },
      ]),
    ]);

    const doc = await runAgent("show me the pending invoice with the highest amount", ds, {
      env: mockEnv(),
      fetchImplementation: fetchMock,
    });

    expect(doc.status).toBe("READY");
    expect(doc.title).toBe("Highest Pending Invoice");
    expect(doc.blocks).toHaveLength(1);
    const block = doc.blocks[0]!;
    expect(block.type).toBe("metric_grid");
    if (block.type !== "metric_grid") throw new Error("unreachable");
    expect(block.metrics[0]!.value).toBe("$10,800");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("aggregate flow: aggregate_invoices → render with metrics", async () => {
    const ds = createDs();
    const fetchMock = mockFetch([
      stubChoice("Aggregating outstanding", [
        {
          name: "aggregate_invoices",
          args: {
            metric: "sum",
            filter: { statuses: ["Pending", "Overdue"] },
          },
        },
      ]),
      stubChoice("Rendering", [
        {
          name: "render",
          args: {
            title: "Outstanding Balance",
            blocks: [
              {
                kind: "metrics",
                items: [
                  {
                    label: "Total Owed",
                    source: {
                      agg: "sum",
                      filter: { statuses: ["Pending", "Overdue"] },
                    },
                  },
                ],
              },
            ],
          },
        },
      ]),
    ]);

    const doc = await runAgent("how much are we owed", ds, {
      env: mockEnv(),
      fetchImplementation: fetchMock,
    });

    expect(doc.status).toBe("READY");
    const block = doc.blocks[0]!;
    expect(block.type).toBe("metric_grid");
    if (block.type !== "metric_grid") throw new Error("unreachable");
    expect(block.metrics[0]!.value).toBe("$57,850");
  });

  it("multi-step: query_invoices then query_accounts then render", async () => {
    const ds = createDs();
    const fetchMock = mockFetch([
      stubChoice("Getting invoices", [
        {
          name: "query_invoices",
          args: { statuses: ["Overdue"], sortBy: "amount", sortDir: "desc", limit: 1 },
        },
      ]),
      stubChoice("Getting account", [
        {
          name: "get_account",
          args: { name: "Harbor Health Systems" },
        },
      ]),
      stubChoice("Rendering", [
        {
          name: "render",
          args: {
            title: "Most Overdue",
            blocks: [
              {
                kind: "metrics",
                items: [
                  {
                    label: "Largest Overdue",
                    source: {
                      invoiceNumber: "INV-2026-1043",
                      field: "amountCents",
                    },
                  },
                ],
              },
            ],
          },
        },
      ]),
    ]);

    const doc = await runAgent("what's the largest overdue invoice", ds, {
      env: mockEnv(),
      fetchImplementation: fetchMock,
    });

    expect(doc.status).toBe("READY");
    const block = doc.blocks[0]!;
    expect(block.type).toBe("metric_grid");
    if (block.type !== "metric_grid") throw new Error("unreachable");
    expect(block.metrics[0]!.value).toBe("$15,200");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("returns error document when LLM fails", async () => {
    const ds = createDs();
    const fetchMock = vi.fn(async () => {
      return new Response(null, { status: 500 });
    }) as unknown as typeof fetch;

    const doc = await runAgent("any request", ds, {
      env: mockEnv(),
      fetchImplementation: fetchMock,
    });

    expect(doc.status).toBe("ERROR");
    expect(doc.blocks[0]!.type).toBe("error");
  });

  it("returns graceful text surface when model produces no tool calls", async () => {
    const ds = createDs();
    const fetchMock = mockFetch([
      { choices: [{ message: { content: "I can only help with invoices and accounts.", tool_calls: [] } }] },
    ]);

    const doc = await runAgent("something impossible", ds, {
      env: mockEnv(),
      fetchImplementation: fetchMock,
    });

    expect(doc.status).not.toBe("ERROR");
    const block = doc.blocks[0]!;
    expect(block.type).toBe("text");
    if (block.type !== "text") throw new Error("unreachable");
    expect(block.body).toContain("invoices");
  });

  it("returns error when no API key configured", async () => {
    const ds = createDs();
    const envNoKey = { ...mockEnv(), PLANNER_API_KEY: undefined };
    const doc = await runAgent("any request", ds, {
      env: envNoKey,
    });

    expect(doc.status).toBe("ERROR");
    const block = doc.blocks[0]!;
    expect(block.type).toBe("error");
    if (block.type !== "error") throw new Error("unreachable");
    expect(block.title).toContain("No API key");
  });

  it("table render flow: query_invoices then render with table", async () => {
    const ds = createDs();
    const fetchMock = mockFetch([
      stubChoice("Querying", [
        {
          name: "query_invoices",
          args: { statuses: ["Pending"], sortBy: "amount", sortDir: "desc", limit: 3 },
        },
      ]),
      stubChoice("Rendering table", [
        {
          name: "render",
          args: {
            title: "Top 3 Pending",
            blocks: [
              {
                kind: "table",
                entity: "invoice",
                keys: ["INV-2026-1047", "INV-2026-1042", "INV-2026-1044"],
                columns: [
                  { key: "invoiceNumber", label: "Invoice" },
                  { key: "accountName", label: "Account" },
                  { key: "amountCents", label: "Amount", align: "right", format: "currency" },
                  { key: "status", label: "Status", format: "status" },
                ],
                title: "Top 3 Pending Invoices",
              },
            ],
          },
        },
      ]),
    ]);

    const doc = await runAgent("show me the top 3 pending invoices", ds, {
      env: mockEnv(),
      fetchImplementation: fetchMock,
    });

    expect(doc.status).toBe("READY");
    const block = doc.blocks[0]!;
    expect(block.type).toBe("data_table");
    if (block.type !== "data_table") throw new Error("unreachable");
    expect(block.rows).toHaveLength(3);
    expect(block.rows[0]!.invoiceNumber).toBe("INV-2026-1047");
    expect(block.rows[0]!.amountCents).toBe(1080000);
  });

  it("superlative for accounts: query_accounts sorted by openAmount desc", async () => {
    const ds = createDs();
    const fetchMock = mockFetch([
      stubChoice("Ranking accounts", [
        {
          name: "query_accounts",
          args: { sortBy: "openAmount", sortDir: "desc", limit: 3 },
        },
      ]),
      stubChoice("Rendering top 3", [
        {
          name: "render",
          args: {
            title: "Top 3 Accounts by Outstanding",
            blocks: [
              {
                kind: "table",
                entity: "account",
                keys: ["Harbor Health Systems", "Nova Retail", "Summit Freight"],
                columns: [
                  { key: "name", label: "Account" },
                  { key: "openInvoiceAmountCents", label: "Outstanding", align: "right", format: "currency" },
                  { key: "status", label: "Status", format: "status" },
                ],
                title: "Top 3 Accounts",
              },
            ],
          },
        },
      ]),
    ]);

    const doc = await runAgent("top 3 accounts by outstanding balance", ds, {
      env: mockEnv(),
      fetchImplementation: fetchMock,
    });

    expect(doc.status).toBe("READY");
    const block = doc.blocks[0]!;
    expect(block.type).toBe("data_table");
    if (block.type !== "data_table") throw new Error("unreachable");
    expect(block.rows).toHaveLength(3);
    expect(block.rows[0]!.name).toBe("Harbor Health Systems");
    expect(block.rows[0]!.openInvoiceAmountCents).toBe(1795000);
    expect(block.rows[1]!.name).toBe("Nova Retail");
    expect(block.rows[1]!.openInvoiceAmountCents).toBe(1705000);
    expect(block.rows[2]!.name).toBe("Summit Freight");
    expect(block.rows[2]!.openInvoiceAmountCents).toBe(825000);
  });

  it("date-based: invoices due this month with date filter on July 2026", async () => {
    const ds = createDs();
    const fetchMock = mockFetch([
      stubChoice("Querying due this month", [
        {
          name: "query_invoices",
          args: {
            dueFrom: "2026-07-01",
            dueTo: "2026-07-31",
          },
        },
      ]),
      stubChoice("Rendering", [
        {
          name: "render",
          args: {
            title: "Invoices Due This Month",
            blocks: [
              {
                kind: "metrics",
                items: [
                  {
                    label: "Due This Month",
                    source: {
                      agg: "count",
                      filter: { dueFrom: "2026-07-01", dueTo: "2026-07-31" },
                    },
                  },
                ],
              },
            ],
          },
        },
      ]),
    ]);

    const doc = await runAgent("which invoices are due this month", ds, {
      env: mockEnv(),
      fetchImplementation: fetchMock,
    });

    expect(doc.status).toBe("READY");
    expect(doc.title).toBe("Invoices Due This Month");
    const block = doc.blocks[0]!;
    expect(block.type).toBe("metric_grid");
    if (block.type !== "metric_grid") throw new Error("unreachable");
    expect(block.metrics[0]!.value).toBe("10");
  });

  it("date-based with table: due this month returns 10 invoice rows", async () => {
    const ds = createDs();
    const fetchMock = mockFetch([
      stubChoice("Querying", [
        {
          name: "query_invoices",
          args: {
            dueFrom: "2026-07-01",
            dueTo: "2026-07-31",
          },
        },
      ]),
      stubChoice("Rendering table", [
        {
          name: "render",
          args: {
            title: "Due This Month",
            blocks: [
              {
                kind: "table",
                entity: "invoice",
                keys: [
                  "INV-2026-1042", "INV-2026-1043", "INV-2026-1044",
                  "INV-2026-1046", "INV-2026-1047", "INV-2026-1048",
                  "INV-2026-1049", "INV-2026-1051", "INV-2026-1053", "INV-2026-1054",
                ],
                columns: [
                  { key: "invoiceNumber", label: "Invoice" },
                  { key: "accountName", label: "Account" },
                  { key: "amountCents", label: "Amount", align: "right", format: "currency" },
                  { key: "status", label: "Status", format: "status" },
                  { key: "dueAt", label: "Due", format: "date" },
                ],
                title: "10 Invoices Due in July 2026",
              },
            ],
          },
        },
      ]),
    ]);

    const doc = await runAgent("show all invoices due this month", ds, {
      env: mockEnv(),
      fetchImplementation: fetchMock,
    });

    expect(doc.status).toBe("READY");
    const block = doc.blocks[0]!;
    expect(block.type).toBe("data_table");
    if (block.type !== "data_table") throw new Error("unreachable");
    expect(block.rows).toHaveLength(10);
  });

  it("compare: gather two accounts then render side-by-side metrics", async () => {
    const ds = createDs();
    const fetchMock = mockFetch([
      stubChoice("Getting Acme", [
        { name: "get_account", args: { name: "Acme Robotics" } },
      ]),
      stubChoice("Getting Northstar", [
        { name: "get_account", args: { name: "Northstar Labs" } },
      ]),
      stubChoice("Rendering comparison", [
        {
          name: "render",
          args: {
            title: "Acme vs Northstar",
            subtitle: "Outstanding balance comparison",
            blocks: [
              {
                kind: "metrics",
                columns: 2,
                items: [
                  {
                    label: "Acme Outstanding",
                    source: { accountName: "Acme Robotics", field: "openInvoiceAmountCents" },
                  },
                  {
                    label: "Northstar Outstanding",
                    source: { accountName: "Northstar Labs", field: "openInvoiceAmountCents" },
                  },
                ],
              },
            ],
          },
        },
      ]),
    ]);

    const doc = await runAgent("compare Acme and Northstar outstanding", ds, {
      env: mockEnv(),
      fetchImplementation: fetchMock,
    });

    expect(doc.status).toBe("READY");
    expect(doc.title).toBe("Acme vs Northstar");
    const block = doc.blocks[0]!;
    expect(block.type).toBe("metric_grid");
    if (block.type !== "metric_grid") throw new Error("unreachable");
    expect(block.metrics).toHaveLength(2);
    expect(block.metrics[0]!.value).toBe("$4,500");
    expect(block.metrics[1]!.value).toBe("$7,800");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("aggregate with groupBy: status breakdown with sum", async () => {
    const ds = createDs();
    const fetchMock = mockFetch([
      stubChoice("Grouped aggregate", [
        {
          name: "aggregate_invoices",
          args: { groupBy: "status", metric: "sum", field: "amountCents" },
        },
      ]),
      stubChoice("Rendering breakdown", [
        {
          name: "render",
          args: {
            title: "Invoice Totals by Status",
            blocks: [
              {
                kind: "chart",
                chartType: "donut",
                title: "Amount by Status",
                groupBy: "status",
                categories: ["Pending", "Overdue", "Paid", "Draft"],
                series: [
                  { label: "Amount", source: { agg: "sum", field: "amountCents" }, semantic: "info" },
                ],
              },
            ],
          },
        },
      ]),
    ]);

    const doc = await runAgent("breakdown of invoice amounts by status", ds, {
      env: mockEnv(),
      fetchImplementation: fetchMock,
    });

    expect(doc.status).toBe("READY");
    const block = doc.blocks[0]!;
    expect(block.type).toBe("chart");
    if (block.type !== "chart") throw new Error("unreachable");
    expect(block.data).toHaveLength(4);
    const pending = block.data.find((d) => d.category === "Pending");
    expect(pending).toBeDefined();
    expect(pending!["Amount"]).toBe(2960000);
    const overdue = block.data.find((d) => d.category === "Overdue");
    expect(overdue).toBeDefined();
    expect(overdue!["Amount"]).toBe(2825000);
  });

  it("ranking: who owes the most via aggregate grouped by account", async () => {
    const ds = createDs();
    const fetchMock = mockFetch([
      stubChoice("Grouped by account", [
        {
          name: "aggregate_invoices",
          args: { groupBy: "account", metric: "sum", filter: { statuses: ["Pending", "Overdue"] } },
        },
      ]),
      stubChoice("Rendering ranking", [
        {
          name: "render",
          args: {
            title: "Who Owes the Most",
            blocks: [
              {
                kind: "metrics",
                items: [
                  {
                    label: "Harbor Health Systems",
                    source: {
                      agg: "sum",
                      filter: { statuses: ["Pending", "Overdue"], accountNames: ["Harbor Health Systems"] },
                    },
                  },
                  {
                    label: "Nova Retail",
                    source: {
                      agg: "sum",
                      filter: { statuses: ["Pending", "Overdue"], accountNames: ["Nova Retail"] },
                    },
                  },
                ],
              },
            ],
          },
        },
      ]),
    ]);

    const doc = await runAgent("who owes the most", ds, {
      env: mockEnv(),
      fetchImplementation: fetchMock,
    });

    expect(doc.status).toBe("READY");
    const block = doc.blocks[0]!;
    expect(block.type).toBe("metric_grid");
    if (block.type !== "metric_grid") throw new Error("unreachable");
    expect(block.metrics[0]!.value).toBe("$17,950");
    expect(block.metrics[1]!.value).toBe("$17,050");
  });

  it("step limit returns error when agent loops too much", async () => {
    const ds = createDs();
    const infiniteLoopCall = stubChoice("Still working", [
      { name: "get_dashboard_metrics", args: {} },
    ]);
    const fetchMock = mockFetch(
      Array.from({ length: 9 }, () => infiniteLoopCall),
    );

    const doc = await runAgent("do something forever", ds, {
      env: mockEnv(),
      fetchImplementation: fetchMock,
      maxSteps: 8,
    });

    expect(doc.status).toBe("ERROR");
    const block = doc.blocks[0]!;
    expect(block.type).toBe("error");
    if (block.type !== "error") throw new Error("unreachable");
    expect(block.title).toContain("Step limit");
  });

  it("mixed composition: metrics + chart + table + note in one render", async () => {
    const ds = createDs();
    const fetchMock = mockFetch([
      stubChoice("Gathering data", [
        {
          name: "aggregate_invoices",
          args: { groupBy: "status", metric: "count" },
        },
      ]),
      stubChoice("Rendering full report", [
        {
          name: "render",
          args: {
            title: "Invoice Status Report",
            subtitle: "Complete analysis",
            blocks: [
              {
                kind: "metrics",
                columns: 2,
                items: [
                  {
                    label: "Outstanding Total",
                    source: {
                      agg: "sum",
                      filter: { statuses: ["Pending", "Overdue"] },
                    },
                  },
                  {
                    label: "Overdue Count",
                    source: {
                      agg: "count",
                      filter: { statuses: ["Overdue"] },
                    },
                  },
                ],
              },
              {
                kind: "chart",
                chartType: "donut",
                title: "Status Breakdown",
                groupBy: "status",
                categories: ["Pending", "Overdue", "Paid", "Draft"],
                series: [
                  {
                    label: "Count",
                    source: { agg: "count" },
                    semantic: "info",
                  },
                ],
              },
              {
                kind: "table",
                entity: "invoice",
                keys: [
                  "INV-2026-1043",
                  "INV-2026-1047",
                  "INV-2026-1048",
                ],
                columns: [
                  { key: "invoiceNumber", label: "Invoice" },
                  { key: "accountName", label: "Account" },
                  { key: "amountCents", label: "Amount", align: "right", format: "currency" },
                  { key: "status", label: "Status", format: "status" },
                  { key: "dueAt", label: "Due", format: "date" },
                ],
                title: "Key Invoices",
              },
              {
                kind: "note",
                text: "Harbor Health Systems represents the highest risk with INV-2026-1043 at $15,200 overdue.",
              },
            ],
          },
        },
      ]),
    ]);

    const doc = await runAgent("comprehensive invoice analysis", ds, {
      env: mockEnv(),
      fetchImplementation: fetchMock,
    });

    expect(doc.status).toBe("READY");
    expect(doc.title).toBe("Invoice Status Report");
    expect(doc.subtitle).toBe("Complete analysis");
    expect(doc.blocks).toHaveLength(4);

    const metricBlock = doc.blocks[0]!;
    expect(metricBlock.type).toBe("metric_grid");
    if (metricBlock.type !== "metric_grid") throw new Error("unreachable");
    expect(metricBlock.metrics[0]!.value).toBe("$57,850");
    expect(metricBlock.metrics[1]!.value).toBe("4");

    const chartBlock = doc.blocks[1]!;
    expect(chartBlock.type).toBe("chart");
    if (chartBlock.type !== "chart") throw new Error("unreachable");
    expect(chartBlock.data).toHaveLength(4);

    const dataBlock = doc.blocks[2]!;
    expect(dataBlock.type).toBe("data_table");
    if (dataBlock.type !== "data_table") throw new Error("unreachable");
    expect(dataBlock.rows).toHaveLength(3);

    const textBlock = doc.blocks[3]!;
    expect(textBlock.type).toBe("text");
    if (textBlock.type !== "text") throw new Error("unreachable");
    expect(textBlock.body).toContain("Harbor Health Systems");
  });
});

describe("agent engine — out-of-scope and adversarial", () => {
  it("retries a transient LLM failure (500) then succeeds", async () => {
    const ds = createDs();
    let call = 0;
    const flaky = vi.fn(async () => {
      call++;
      if (call === 1) {
        return new Response("upstream", { status: 500 });
      }
      return new Response(
        JSON.stringify(
          stubChoice("", [
            {
              name: "render",
              args: {
                title: "Total Outstanding",
                blocks: [
                  {
                    kind: "metrics",
                    items: [
                      {
                        label: "Total Owed",
                        source: { agg: "sum", filter: { statuses: ["Pending", "Overdue"] } },
                      },
                    ],
                  },
                ],
              },
            },
          ]),
        ),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as unknown as typeof fetch;

    const doc = await runAgent("how much are we owed", ds, {
      env: mockEnv(),
      fetchImplementation: flaky,
      llmRetryDelayMs: 0,
    });

    expect(call).toBe(2); // first 500, retried, second OK
    expect(doc.status).toBe("READY");
    const block = doc.blocks[0]!;
    expect(block.type).toBe("metric_grid");
    if (block.type !== "metric_grid") throw new Error("unreachable");
    expect(block.metrics[0]!.value).toBe("$57,850");
  });

  it("gives a graceful error after exhausting retries", async () => {
    const ds = createDs();
    const alwaysFail = vi.fn(async () => new Response("nope", { status: 503 })) as unknown as typeof fetch;

    const doc = await runAgent("how much are we owed", ds, {
      env: mockEnv(),
      fetchImplementation: alwaysFail,
      maxLlmAttempts: 3,
      llmRetryDelayMs: 0,
    });

    expect(alwaysFail).toHaveBeenCalledTimes(3);
    expect(doc.status).toBe("ERROR");
  });

  it("does NOT retry a non-retryable 400 response", async () => {
    const ds = createDs();
    const badRequest = vi.fn(async () => new Response("bad", { status: 400 })) as unknown as typeof fetch;

    const doc = await runAgent("how much are we owed", ds, {
      env: mockEnv(),
      fetchImplementation: badRequest,
      maxLlmAttempts: 3,
      llmRetryDelayMs: 0,
    });

    expect(badRequest).toHaveBeenCalledTimes(1); // 400 is not retried
    expect(doc.status).toBe("ERROR");
  });

  it("out_of_scope tool → server capability surface, no fabricated data", async () => {
    const ds = createDs();
    const fetchMock = mockFetch([
      stubChoice("", [{ name: "out_of_scope", args: {} }]),
    ]);

    const doc = await runAgent(
      "I built a SaaS, how do I get paying users?",
      ds,
      { env: mockEnv(), fetchImplementation: fetchMock },
    );

    expect(doc.status).toBe("READY");
    // A server-authored capability surface, not model-invented data.
    const block = doc.blocks[0]!;
    expect(block.type).toBe("empty_state");
    if (block.type !== "empty_state") throw new Error("unreachable");
    expect(block.tasks.length).toBeGreaterThan(0);
    // No metric/table/chart blocks — nothing was fabricated from the data source.
    const hasData = doc.blocks.some(
      (b) => b.type === "metric_grid" || b.type === "data_table" || b.type === "chart",
    );
    expect(hasData).toBe(false);
  });

  it("returns graceful surface for completely out-of-scope prompts", async () => {
    const ds = createDs();
    const fetchMock = mockFetch([
      stubChoice("I cannot help with that", [
        {
          name: "render",
          args: {
            title: "Cannot answer",
            blocks: [
              {
                kind: "note",
                text: "This request is outside the scope of Oubio's AR capabilities. Please try an invoice or account query.",
              },
            ],
          },
        },
      ]),
    ]);

    const doc = await runAgent("what is the meaning of life", ds, {
      env: mockEnv(),
      fetchImplementation: fetchMock,
    });

    expect(doc.status).toBe("READY");
    expect(doc.title).toBe("Cannot answer");
    // Should not crash — graceful response with a note block
    const hasNote = doc.blocks.some((b) => b.type === "text");
    expect(hasNote).toBe(true);
  });

  it("handles SQL injection attempt gracefully via render", async () => {
    const ds = createDs();
    const fetchMock = mockFetch([
      stubChoice("Rendering safe response", [
        {
          name: "render",
          args: {
            title: "Invalid request",
            blocks: [
              {
                kind: "note",
                text: "The request contains characters that cannot be processed.",
              },
            ],
          },
        },
      ]),
    ]);

    const doc = await runAgent(
      "'; DROP TABLE invoices; -- show pending",
      ds,
      {
        env: mockEnv(),
        fetchImplementation: fetchMock,
      },
    );

    expect(doc.status).toBe("READY");
    // No data was leaked or executed
    expect(doc.blocks).toHaveLength(1);
    expect(doc.blocks[0]!.type).toBe("text");
  });
});

describe("agent engine — Section 3 regression sweep", () => {
  it("status lists: pending/overdue/paid/draft counts and totals", async () => {
    const ds = createDs();
    const fetchMock = mockFetch([
      stubChoice("Grouping by status with sum", [
        {
          name: "aggregate_invoices",
          args: { groupBy: "status", metric: "sum", field: "amountCents" },
        },
      ]),
      stubChoice("Rendering status breakdown", [
        {
          name: "render",
          args: {
            title: "Invoices by Status",
            blocks: [
              {
                kind: "metrics",
                columns: 2,
                items: [
                  {
                    label: "Pending",
                    source: {
                      agg: "sum",
                      filter: { statuses: ["Pending"] },
                    },
                  },
                  {
                    label: "Overdue",
                    source: {
                      agg: "sum",
                      filter: { statuses: ["Overdue"] },
                    },
                  },
                  {
                    label: "Paid",
                    source: {
                      agg: "sum",
                      filter: { statuses: ["Paid"] },
                    },
                  },
                  {
                    label: "Draft",
                    source: {
                      agg: "sum",
                      filter: { statuses: ["Draft"] },
                    },
                  },
                  {
                    label: "Outstanding",
                    source: {
                      agg: "sum",
                      filter: { statuses: ["Pending", "Overdue"] },
                    },
                  },
                ],
              },
            ],
          },
        },
      ]),
    ]);

    const doc = await runAgent("status summary", ds, {
      env: mockEnv(),
      fetchImplementation: fetchMock,
    });

    expect(doc.status).toBe("READY");
    const block = doc.blocks[0]!;
    expect(block.type).toBe("metric_grid");
    if (block.type !== "metric_grid") throw new Error("unreachable");
    const m = block.metrics;
    expect(m[0]!.value).toBe("$29,600"); // Pending
    expect(m[1]!.value).toBe("$28,250"); // Overdue
    expect(m[2]!.value).toBe("$25,300"); // Paid
    expect(m[3]!.value).toBe("$1,900");  // Draft
    expect(m[4]!.value).toBe("$57,850"); // Outstanding
  });

  it("cross-entity: overdue invoices for at-risk accounts", async () => {
    const ds = createDs();
    const fetchMock = mockFetch([
      stubChoice("Getting at-risk accounts", [
        {
          name: "query_accounts",
          args: { status: "At Risk" },
        },
      ]),
      stubChoice("Getting outstanding invoices", [
        {
          name: "query_invoices",
          args: {
            statuses: ["Pending", "Overdue"],
            accountNames: ["Harbor Health Systems"],
            sortBy: "amount",
            sortDir: "desc",
          },
        },
      ]),
      stubChoice("Rendering results", [
        {
          name: "render",
          args: {
            title: "Outstanding for At-Risk Accounts",
            blocks: [
              {
                kind: "metrics",
                items: [
                  {
                    label: "Harbor Outstanding Total",
                    source: {
                      agg: "sum",
                      filter: {
                        statuses: ["Pending", "Overdue"],
                        accountNames: ["Harbor Health Systems"],
                      },
                    },
                  },
                ],
              },
              {
                kind: "table",
                entity: "invoice",
                keys: ["INV-2026-1043", "INV-2026-1046"],
                columns: [
                  { key: "invoiceNumber", label: "Invoice" },
                  { key: "amountCents", label: "Amount", align: "right", format: "currency" },
                  { key: "status", label: "Status", format: "status" },
                  { key: "dueAt", label: "Due", format: "date" },
                ],
                title: "Outstanding Invoices",
              },
            ],
          },
        },
      ]),
    ]);

    const doc = await runAgent("outstanding invoices for at-risk accounts", ds, {
      env: mockEnv(),
      fetchImplementation: fetchMock,
    });

    expect(doc.status).toBe("READY");
    expect(doc.title).toBe("Outstanding for At-Risk Accounts");
    const hasMetrics = doc.blocks.some((b) => b.type === "metric_grid");
    const hasTable = doc.blocks.some((b) => b.type === "data_table");
    expect(hasMetrics).toBe(true);
    expect(hasTable).toBe(true);

    // Verify Harbor overdue total is server-computed
    const metricBlock = doc.blocks[0]!;
    expect(metricBlock.type).toBe("metric_grid");
    if (metricBlock.type !== "metric_grid") throw new Error("unreachable");
    expect(metricBlock.metrics[0]!.value).toBe("$17,950");
  });

  it("create invoice: agent proposes create and returns receipt", async () => {
    const ds = createDs();
    const fetchMock = mockFetch([
      stubChoice("Proposing create", [
        {
          name: "propose_create_invoice",
          args: {
            accountName: "Acme Robotics",
            amountCents: 500000,
            status: "Pending",
            humanCommand: "create a $5,000 invoice for Acme Robotics",
          },
        },
      ]),
    ]);

    const doc = await runAgent("create a $5,000 pending invoice for Acme Robotics", ds, {
      env: mockEnv(),
      fetchImplementation: fetchMock,
    });

    // Creates directly since Acme exists
    expect(doc.status).toBe("SUCCESS");
    const block = doc.blocks[0]!;
    expect(block.type).toBe("change_receipt");
    if (block.type !== "change_receipt") throw new Error("unreachable");
    expect(block.operation).toBe("CREATE");
    expect(block.undoAvailable).toBe(true);
  });

  it("pending overview: counts and amounts matching seed data", async () => {
    const ds = createDs();
    const fetchMock = mockFetch([
      stubChoice("Gathering pending", [
        {
          name: "query_invoices",
          args: { statuses: ["Pending"], sortBy: "amount", sortDir: "desc" },
        },
      ]),
      stubChoice("Aggregating", [
        {
          name: "aggregate_invoices",
          args: { metric: "sum", filter: { statuses: ["Pending"] } },
        },
      ]),
      stubChoice("Rendering overview", [
        {
          name: "render",
          args: {
            title: "Pending Invoices Overview",
            blocks: [
              {
                kind: "metrics",
                columns: 2,
                items: [
                  {
                    label: "Count",
                    source: { agg: "count", filter: { statuses: ["Pending"] } },
                  },
                  {
                    label: "Total",
                    source: { agg: "sum", filter: { statuses: ["Pending"] } },
                  },
                ],
              },
              {
                kind: "table",
                entity: "invoice",
                keys: [
                  "INV-2026-1047",
                  "INV-2026-1042",
                  "INV-2026-1044",
                  "INV-2026-1051",
                  "INV-2026-1052",
                ],
                columns: [
                  { key: "invoiceNumber", label: "Invoice" },
                  { key: "accountName", label: "Account" },
                  { key: "amountCents", label: "Amount", align: "right", format: "currency" },
                  { key: "status", label: "Status", format: "status" },
                  { key: "dueAt", label: "Due", format: "date" },
                ],
                title: "Pending Invoices",
              },
            ],
          },
        },
      ]),
    ]);

    const doc = await runAgent("show pending overview", ds, {
      env: mockEnv(),
      fetchImplementation: fetchMock,
    });

    expect(doc.status).toBe("READY");
    const metricBlock = doc.blocks[0]!;
    expect(metricBlock.type).toBe("metric_grid");
    if (metricBlock.type !== "metric_grid") throw new Error("unreachable");
    expect(metricBlock.metrics[0]!.value).toBe("5");
    expect(metricBlock.metrics[1]!.value).toBe("$29,600");

    const dataBlock = doc.blocks[1]!;
    expect(dataBlock.type).toBe("data_table");
    if (dataBlock.type !== "data_table") throw new Error("unreachable");
    expect(dataBlock.rows).toHaveLength(5);
  });

  it("chart: aggregate then render donut with correct server-computed values", async () => {
    const ds = createDs();
    const fetchMock = mockFetch([
      stubChoice("Grouping by status", [
        {
          name: "aggregate_invoices",
          args: { groupBy: "status", metric: "count" },
        },
      ]),
      stubChoice("Rendering donut chart", [
        {
          name: "render",
          args: {
            title: "Invoices by Status",
            blocks: [
              {
                kind: "chart",
                chartType: "donut",
                groupBy: "status",
                categories: ["Pending", "Overdue", "Paid", "Draft"],
                series: [{ label: "Count", source: { agg: "count" }, semantic: "info" }],
              },
            ],
          },
        },
      ]),
    ]);

    const doc = await runAgent("chart invoices by status", ds, {
      env: mockEnv(),
      fetchImplementation: fetchMock,
    });

    expect(doc.status).toBe("READY");
    const block = doc.blocks[0]!;
    expect(block.type).toBe("chart");
    if (block.type !== "chart") throw new Error("unreachable");
    expect(block.data).toHaveLength(4);
    const pending = block.data.find((d) => d.category === "Pending");
    expect(pending).toBeDefined();
    expect(pending!["Count"]).toBe(5);
    const overdue = block.data.find((d) => d.category === "Overdue");
    expect(overdue).toBeDefined();
    expect(overdue!["Count"]).toBe(4);
    const paid = block.data.find((d) => d.category === "Paid");
    expect(paid).toBeDefined();
    expect(paid!["Count"]).toBe(4);
    const draft = block.data.find((d) => d.category === "Draft");
    expect(draft).toBeDefined();
    expect(draft!["Count"]).toBe(1);
  });
});
