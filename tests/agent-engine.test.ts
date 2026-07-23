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
    expect(doc.blocks[0]!.type).toBe("metric_grid");
    if (doc.blocks[0]!.type === "metric_grid") {
      expect(doc.blocks[0]!.metrics[0]!.value).toBe("$10,800");
    }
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
    if (doc.blocks[0]!.type === "metric_grid") {
      expect(doc.blocks[0]!.metrics[0]!.value).toBe("$57,850");
    }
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
    if (doc.blocks[0]!.type === "metric_grid") {
      expect(doc.blocks[0]!.metrics[0]!.value).toBe("$15,200");
    }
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

  it("returns error when no tool calls produced", async () => {
    const ds = createDs();
    const fetchMock = mockFetch([
      { choices: [{ message: { content: "I cannot help", tool_calls: [] } }] },
    ]);

    const doc = await runAgent("something impossible", ds, {
      env: mockEnv(),
      fetchImplementation: fetchMock,
    });

    expect(doc.status).toBe("ERROR");
  });

  it("returns error when no API key configured", async () => {
    const ds = createDs();
    const envNoKey = { ...mockEnv(), PLANNER_API_KEY: undefined };
    const doc = await runAgent("any request", ds, {
      env: envNoKey,
    });

    expect(doc.status).toBe("ERROR");
    if (doc.blocks[0]!.type === "error") {
      expect(doc.blocks[0]!.title).toContain("No API key");
    }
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
    expect(doc.blocks[0]!.type).toBe("data_table");
    if (doc.blocks[0]!.type === "data_table") {
      expect(doc.blocks[0]!.rows).toHaveLength(3);
      expect(doc.blocks[0]!.rows[0]!.invoiceNumber).toBe("INV-2026-1047");
      expect(doc.blocks[0]!.rows[0]!.amountCents).toBe(1080000);
    }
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
    expect(doc.blocks[0]!.type).toBe("data_table");
    if (doc.blocks[0]!.type === "data_table") {
      expect(doc.blocks[0]!.rows).toHaveLength(3);
      expect(doc.blocks[0]!.rows[0]!.name).toBe("Harbor Health Systems");
      expect(doc.blocks[0]!.rows[0]!.openInvoiceAmountCents).toBe(1795000);
      expect(doc.blocks[0]!.rows[1]!.name).toBe("Nova Retail");
      expect(doc.blocks[0]!.rows[1]!.openInvoiceAmountCents).toBe(1705000);
      expect(doc.blocks[0]!.rows[2]!.name).toBe("Summit Freight");
      expect(doc.blocks[0]!.rows[2]!.openInvoiceAmountCents).toBe(825000);
    }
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
    if (doc.blocks[0]!.type === "metric_grid") {
      expect(doc.blocks[0]!.metrics[0]!.value).toBe("10");
    }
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
    if (doc.blocks[0]!.type === "data_table") {
      expect(doc.blocks[0]!.rows).toHaveLength(10);
    }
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
    if (doc.blocks[0]!.type === "metric_grid") {
      expect(doc.blocks[0]!.metrics).toHaveLength(2);
      expect(doc.blocks[0]!.metrics[0]!.value).toBe("$4,500");
      expect(doc.blocks[0]!.metrics[1]!.value).toBe("$7,800");
    }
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
    expect(doc.blocks[0]!.type).toBe("chart");
    if (doc.blocks[0]!.type === "chart") {
      expect(doc.blocks[0]!.data).toHaveLength(4);
      const pending = doc.blocks[0]!.data.find((d) => d.category === "Pending");
      expect(pending).toBeDefined();
      expect(pending!["Amount"]).toBe(2960000);
      const overdue = doc.blocks[0]!.data.find((d) => d.category === "Overdue");
      expect(overdue).toBeDefined();
      expect(overdue!["Amount"]).toBe(2825000);
    }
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
    if (doc.blocks[0]!.type === "metric_grid") {
      expect(doc.blocks[0]!.metrics[0]!.value).toBe("$17,950");
      expect(doc.blocks[0]!.metrics[1]!.value).toBe("$17,050");
    }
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
    if (doc.blocks[0]!.type === "error") {
      expect(doc.blocks[0]!.title).toContain("Step limit");
    }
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

    expect(doc.blocks[0]!.type).toBe("metric_grid");
    if (doc.blocks[0]!.type === "metric_grid") {
      expect(doc.blocks[0]!.metrics[0]!.value).toBe("$57,850");
      expect(doc.blocks[0]!.metrics[1]!.value).toBe("4");
    }

    expect(doc.blocks[1]!.type).toBe("chart");
    if (doc.blocks[1]!.type === "chart") {
      expect(doc.blocks[1]!.data).toHaveLength(4);
    }

    expect(doc.blocks[2]!.type).toBe("data_table");
    if (doc.blocks[2]!.type === "data_table") {
      expect(doc.blocks[2]!.rows).toHaveLength(3);
    }

    expect(doc.blocks[3]!.type).toBe("text");
    if (doc.blocks[3]!.type === "text") {
      expect(doc.blocks[3]!.body).toContain("Harbor Health Systems");
    }
  });
});
