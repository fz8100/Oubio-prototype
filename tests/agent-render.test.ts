import { describe, it, expect } from "vitest";
import { SessionDataSource } from "@/lib/data-source/session-source";
import { buildSessionState } from "@/lib/session/seed";
import { getAppNow } from "@/lib/dates";
import { buildVerifiedDocument } from "@/lib/agent/render";
import type { RenderSpec } from "@/lib/agent/render";

function createDs(): SessionDataSource {
  return new SessionDataSource(buildSessionState(getAppNow()));
}

describe("agent render — metrics", () => {
  it("computes max pending amount from agg spec", async () => {
    const ds = createDs();
    const spec: RenderSpec = {
      title: "Highest Pending",
      blocks: [
        {
          kind: "metrics",
          items: [
            {
              label: "Highest Pending Invoice",
              source: {
                agg: "max",
                field: "amountCents",
                filter: { statuses: ["Pending"] },
              },
            },
          ],
        },
      ],
    };
    const doc = await buildVerifiedDocument(ds, "test request", spec);
    expect(doc.status).toBe("READY");
    expect(doc.blocks).toHaveLength(1);
    const block = doc.blocks[0]!;
    expect(block.type).toBe("metric_grid");
    if (block.type !== "metric_grid") throw new Error("unreachable");
    expect(block.metrics).toHaveLength(1);
    expect(block.metrics[0]!.label).toBe("Highest Pending Invoice");
    expect(block.metrics[0]!.value).toBe("$10,800");
  });

  it("computes outstanding sum", async () => {
    const ds = createDs();
    const spec: RenderSpec = {
      title: "Outstanding",
      blocks: [
        {
          kind: "metrics",
          items: [
            {
              label: "Total Owed",
              source: {
                agg: "sum",
                field: "amountCents",
                filter: { statuses: ["Pending", "Overdue"] },
              },
            },
          ],
        },
      ],
    };
    const doc = await buildVerifiedDocument(ds, "test request", spec);
    const block = doc.blocks[0]!;
    expect(block.type).toBe("metric_grid");
    if (block.type !== "metric_grid") throw new Error("unreachable");
    expect(block.metrics[0]!.value).toBe("$57,850");
  });

  it("computes count metrics", async () => {
    const ds = createDs();
    const spec: RenderSpec = {
      title: "Counts",
      blocks: [
        {
          kind: "metrics",
          items: [
            {
              label: "Total Invoices",
              source: { agg: "count", field: "amountCents" },
            },
            {
              label: "Pending",
              source: {
                agg: "count",
                filter: { statuses: ["Pending"] },
              },
            },
            {
              label: "Overdue",
              source: {
                agg: "count",
                filter: { statuses: ["Overdue"] },
              },
            },
          ],
        },
      ],
    };
    const doc = await buildVerifiedDocument(ds, "test request", spec);
    const block = doc.blocks[0]!;
    expect(block.type).toBe("metric_grid");
    if (block.type !== "metric_grid") throw new Error("unreachable");
    expect(block.metrics[0]!.value).toBe("14");
    expect(block.metrics[1]!.value).toBe("5");
    expect(block.metrics[2]!.value).toBe("4");
  });

  it("resolves metric from invoice number reference", async () => {
    const ds = createDs();
    const spec: RenderSpec = {
      title: "Invoice Amount",
      blocks: [
        {
          kind: "metrics",
          items: [
            {
              label: "INV-2026-1043 Amount",
              source: {
                invoiceNumber: "INV-2026-1043",
                field: "amountCents",
              },
            },
          ],
        },
      ],
    };
    const doc = await buildVerifiedDocument(ds, "test request", spec);
    const block = doc.blocks[0]!;
    expect(block.type).toBe("metric_grid");
    if (block.type !== "metric_grid") throw new Error("unreachable");
    expect(block.metrics[0]!.value).toBe("$15,200");
  });

  it("resolves metric from account name reference", async () => {
    const ds = createDs();
    const spec: RenderSpec = {
      title: "Account Open",
      blocks: [
        {
          kind: "metrics",
          items: [
            {
              label: "Harbor Open Amount",
              source: {
                accountName: "Harbor Health Systems",
                field: "openInvoiceAmountCents",
              },
            },
          ],
        },
      ],
    };
    const doc = await buildVerifiedDocument(ds, "test request", spec);
    const block = doc.blocks[0]!;
    expect(block.type).toBe("metric_grid");
    if (block.type !== "metric_grid") throw new Error("unreachable");
    expect(block.metrics[0]!.value).toBe("$17,950");
  });
});

describe("agent render — table", () => {
  it("materializes invoice table rows from data source", async () => {
    const ds = createDs();
    const spec: RenderSpec = {
      title: "Top Invoice",
      blocks: [
        {
          kind: "table",
          entity: "invoice",
          keys: ["INV-2026-1047"],
          columns: [
            { key: "invoiceNumber", label: "Invoice" },
            { key: "accountName", label: "Account" },
            { key: "amountCents", label: "Amount", align: "right", format: "currency" },
            { key: "status", label: "Status", format: "status" },
          ],
          title: "Result",
        },
      ],
    };
    const doc = await buildVerifiedDocument(ds, "test request", spec);
    expect(doc.blocks).toHaveLength(1);
    const block = doc.blocks[0]!;
    expect(block.type).toBe("data_table");
    if (block.type !== "data_table") throw new Error("unreachable");
    expect(block.rows).toHaveLength(1);
    const row = block.rows[0] as Record<string, unknown>;
    expect(row.invoiceNumber).toBe("INV-2026-1047");
    expect(row.amountCents).toBe(1080000);
    expect(row.status).toBe("Pending");
    expect(row.accountName).toBe("Nova Retail");
  });

  it("materializes multiple invoice rows in specified order", async () => {
    const ds = createDs();
    const spec: RenderSpec = {
      title: "Two Invoices",
      blocks: [
        {
          kind: "table",
          entity: "invoice",
          keys: ["INV-2026-1043", "INV-2026-1047"],
          columns: [
            { key: "invoiceNumber", label: "Invoice" },
            { key: "amountCents", label: "Amount", align: "right", format: "currency" },
          ],
        },
      ],
    };
    const doc = await buildVerifiedDocument(ds, "test request", spec);
    const block = doc.blocks[0]!;
    expect(block.type).toBe("data_table");
    if (block.type !== "data_table") throw new Error("unreachable");
    expect(block.rows).toHaveLength(2);
    expect(block.rows[0]!.invoiceNumber).toBe("INV-2026-1043");
    expect(block.rows[1]!.invoiceNumber).toBe("INV-2026-1047");
  });

  it("drops unknown invoice keys gracefully and notes them", async () => {
    const ds = createDs();
    const spec: RenderSpec = {
      title: "Mixed Keys",
      blocks: [
        {
          kind: "table",
          entity: "invoice",
          keys: ["INV-2026-9999", "INV-2026-1047"],
          columns: [
            { key: "invoiceNumber", label: "Invoice" },
          ],
        },
      ],
    };
    const doc = await buildVerifiedDocument(ds, "test request", spec);
    const block = doc.blocks[0]!;
    expect(block.type).toBe("data_table");
    if (block.type !== "data_table") throw new Error("unreachable");
    expect(block.rows).toHaveLength(1);
    expect(block.rows[0]!.invoiceNumber).toBe("INV-2026-1047");
    expect(block.subtitle).toBeDefined();
    expect(block.subtitle).toContain("unknown");
    expect(block.subtitle).toContain("INV-2026-9999");
  });

  it("all unknown keys produces valid empty document", async () => {
    const ds = createDs();
    const spec: RenderSpec = {
      title: "NotFound",
      blocks: [
        {
          kind: "table",
          entity: "invoice",
          keys: ["INV-2026-9999"],
          columns: [{ key: "invoiceNumber", label: "Invoice" }],
        },
      ],
    };
    const doc = await buildVerifiedDocument(ds, "test request", spec);
    expect(doc.status).toBe("READY");
    expect(doc.blocks[0]!.type).toBe("data_table");
  });

  it("materializes account table rows", async () => {
    const ds = createDs();
    const spec: RenderSpec = {
      title: "Accounts",
      blocks: [
        {
          kind: "table",
          entity: "account",
          keys: ["Harbor Health Systems", "Nova Retail"],
          columns: [
            { key: "name", label: "Name" },
            { key: "status", label: "Status", format: "status" },
            { key: "openInvoiceAmountCents", label: "Open", align: "right", format: "currency" },
          ],
        },
      ],
    };
    const doc = await buildVerifiedDocument(ds, "test request", spec);
    const block = doc.blocks[0]!;
    expect(block.type).toBe("data_table");
    if (block.type !== "data_table") throw new Error("unreachable");
    expect(block.rows).toHaveLength(2);
    expect(block.rows[0]!.name).toBe("Harbor Health Systems");
    expect(block.rows[0]!.openInvoiceAmountCents).toBe(1795000);
  });
});

describe("agent render — chart", () => {
  it("builds donut chart with server-computed values", async () => {
    const ds = createDs();
    const spec: RenderSpec = {
      title: "Status Breakdown",
      blocks: [
        {
          kind: "chart",
          chartType: "donut",
          title: "Invoices by Status",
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
      ],
    };
    const doc = await buildVerifiedDocument(ds, "test request", spec);
    const block = doc.blocks[0]!;
    expect(block.type).toBe("chart");
    if (block.type !== "chart") throw new Error("unreachable");
    expect(block.data).toHaveLength(4);
    const pending = block.data.find((d) => d.category === "Pending");
    expect(pending).toBeDefined();
    expect(pending!["Count"]).toBe(5);
  });

  it("builds account bar chart with sum values", async () => {
    const ds = createDs();
    const spec: RenderSpec = {
      title: "Outstanding by Account",
      blocks: [
        {
          kind: "chart",
          chartType: "bar",
          title: "Outstanding",
          groupBy: "account",
          categories: ["Harbor Health Systems", "Nova Retail"],
          series: [
            {
              label: "Outstanding",
              source: {
                agg: "sum",
                filter: { statuses: ["Pending", "Overdue"] },
              },
              semantic: "warning",
            },
          ],
        },
      ],
    };
    const doc = await buildVerifiedDocument(ds, "test request", spec);
    const block = doc.blocks[0]!;
    expect(block.type).toBe("chart");
    if (block.type !== "chart") throw new Error("unreachable");
    expect(block.data).toHaveLength(2);
    const harbor = block.data.find((d) => d.category === "Harbor Health Systems");
    expect(harbor).toBeDefined();
    expect(harbor!["Outstanding"]).toBe(1795000);
    const nova = block.data.find((d) => d.category === "Nova Retail");
    expect(nova).toBeDefined();
    expect(nova!["Outstanding"]).toBe(1705000);
  });

  it("builds multi-block document with metrics + table", async () => {
    const ds = createDs();
    const spec: RenderSpec = {
      title: "Pending Overview",
      subtitle: "Summary of pending invoices",
      blocks: [
        {
          kind: "metrics",
          columns: 2,
          items: [
            {
              label: "Pending Count",
              source: {
                agg: "count",
                filter: { statuses: ["Pending"] },
              },
            },
            {
              label: "Pending Total",
              source: {
                agg: "sum",
                filter: { statuses: ["Pending"] },
              },
            },
          ],
        },
        {
          kind: "table",
          entity: "invoice",
          keys: ["INV-2026-1042", "INV-2026-1044", "INV-2026-1047"],
          columns: [
            { key: "invoiceNumber", label: "Invoice" },
            { key: "accountName", label: "Account" },
            { key: "amountCents", label: "Amount", align: "right", format: "currency" },
            { key: "status", label: "Status", format: "status" },
          ],
          title: "Pending Invoices",
        },
      ],
    };
    const doc = await buildVerifiedDocument(ds, "test request", spec);
    expect(doc.title).toBe("Pending Overview");
    expect(doc.subtitle).toBe("Summary of pending invoices");
    expect(doc.status).toBe("READY");
    expect(doc.blocks).toHaveLength(2);
    const metricsBlock = doc.blocks[0]!;
    const tableBlock = doc.blocks[1]!;
    expect(metricsBlock.type).toBe("metric_grid");
    expect(tableBlock.type).toBe("data_table");
    if (metricsBlock.type !== "metric_grid") throw new Error("unreachable");
    if (tableBlock.type !== "data_table") throw new Error("unreachable");
    expect(metricsBlock.metrics[0]!.value).toBe("5");
    expect(metricsBlock.metrics[1]!.value).toBe("$29,600");
    expect(tableBlock.rows).toHaveLength(3);
  });

  it("ignores model-supplied values by computing from source", async () => {
    const ds = createDs();
    const spec: RenderSpec = {
      title: "Trust Test",
      blocks: [
        {
          kind: "metrics",
          items: [
            {
              label: "Pending Max",
              source: {
                agg: "max",
                field: "amountCents",
                filter: { statuses: ["Pending"] },
              },
            },
          ],
        },
      ],
    };
    const doc = await buildVerifiedDocument(ds, "test request", spec);
    const block = doc.blocks[0]!;
    expect(block.type).toBe("metric_grid");
    if (block.type !== "metric_grid") throw new Error("unreachable");
    expect(block.metrics[0]!.value).toBe("$10,800");
  });
});

describe("agent render — document validation", () => {
  it("produces a schema-valid canvas document", async () => {
    const ds = createDs();
    const spec: RenderSpec = {
      title: "Valid",
      blocks: [
        {
          kind: "metrics",
          items: [
            {
              label: "Count",
              source: { agg: "count" },
            },
          ],
        },
      ],
    };
    const doc = await buildVerifiedDocument(ds, "test request", spec);
    expect(doc.id).toBeTruthy();
    expect(doc.requestLabel).toBe("test request");
    expect(doc.title).toBe("Valid");
    expect(doc.status).toBe("READY");
    expect(doc.generatedAt).toBeTruthy();
    expect(doc.blocks.length).toBeGreaterThan(0);
  });

  it("mixed composition: metrics + chart + table + note validates", async () => {
    const ds = createDs();
    const spec: RenderSpec = {
      title: "Full Report",
      subtitle: "Comprehensive analysis",
      narrative: "This report summarizes the current invoice portfolio.",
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
          keys: ["INV-2026-1043", "INV-2026-1047", "INV-2026-1048"],
          columns: [
            { key: "invoiceNumber", label: "Invoice" },
            { key: "amountCents", label: "Amount", align: "right", format: "currency" },
            { key: "status", label: "Status", format: "status" },
          ],
          title: "Key Invoices",
        },
        {
          kind: "note",
          text: "Harbor Health Systems INV-2026-1043 is the largest overdue at $15,200.",
        },
      ],
    };
    const doc = await buildVerifiedDocument(ds, "test request", spec);
    expect(doc.status).toBe("READY");
    expect(doc.title).toBe("Full Report");
    expect(doc.subtitle).toBe("Comprehensive analysis");

    const types = doc.blocks.map((b) => b.type);
    expect(types).toEqual(["text", "metric_grid", "chart", "data_table", "text"]);

    const narrativeBlock = doc.blocks[0]!;
    expect(narrativeBlock.type).toBe("text");
    if (narrativeBlock.type !== "text") throw new Error("unreachable");
    expect(narrativeBlock.body).toBe("This report summarizes the current invoice portfolio.");

    const metricBlock = doc.blocks[1]!;
    expect(metricBlock.type).toBe("metric_grid");
    if (metricBlock.type !== "metric_grid") throw new Error("unreachable");
    expect(metricBlock.metrics[0]!.value).toBe("$57,850");
    expect(metricBlock.metrics[1]!.value).toBe("4");

    const chartBlock = doc.blocks[2]!;
    expect(chartBlock.type).toBe("chart");
    if (chartBlock.type !== "chart") throw new Error("unreachable");
    expect(chartBlock.data).toHaveLength(4);
    const pending = chartBlock.data.find((d) => d.category === "Pending");
    expect(pending!["Count"]).toBe(5);

    const dataTableBlock = doc.blocks[3]!;
    expect(dataTableBlock.type).toBe("data_table");
    if (dataTableBlock.type !== "data_table") throw new Error("unreachable");
    expect(dataTableBlock.rows).toHaveLength(3);

    const noteBlock = doc.blocks[4]!;
    expect(noteBlock.type).toBe("text");
    if (noteBlock.type !== "text") throw new Error("unreachable");
    expect(noteBlock.body).toContain("Harbor Health Systems");
  });
});

describe("agent render — adversarial trust tests", () => {
  it("server recomputes metric values — model-supplied figures are ignored", async () => {
    const ds = createDs();
    // Craft a table that uses real invoice keys but the columns include
    // amountCents which must be read from ds, not from any model-supplied value.
    const spec: RenderSpec = {
      title: "Trust Test",
      blocks: [
        {
          kind: "table",
          entity: "invoice",
          keys: ["INV-2026-1042", "INV-2026-1044"],
          columns: [
            { key: "invoiceNumber", label: "Invoice" },
            { key: "amountCents", label: "Amount", align: "right", format: "currency" },
            { key: "status", label: "Status", format: "status" },
          ],
        },
      ],
    };
    const doc = await buildVerifiedDocument(ds, "adversarial test", spec);
    expect(doc.status).toBe("READY");
    const block = doc.blocks[0]!;
    expect(block.type).toBe("data_table");
    if (block.type !== "data_table") throw new Error("unreachable");
    expect(block.rows).toHaveLength(2);
    // INV-2026-1042 = $7,800 (780000 cents)
    expect(block.rows[0]!.amountCents).toBe(780000);
    expect(block.rows[0]!.status).toBe("Pending");
    // INV-2026-1044 = $6,400 (640000 cents)
    expect(block.rows[1]!.amountCents).toBe(640000);
    expect(block.rows[1]!.status).toBe("Pending");
  });

  it("non-existent invoice references are dropped — document remains valid", async () => {
    const ds = createDs();
    const spec: RenderSpec = {
      title: "Invalid Refs",
      blocks: [
        {
          kind: "metrics",
          items: [
            {
              label: "Fake Invoice",
              source: {
                invoiceNumber: "INV-9999-9999",
                field: "amountCents",
              },
            },
          ],
        },
        {
          kind: "table",
          entity: "invoice",
          keys: ["INV-9999-9999", "INV-8888-8888"],
          columns: [
            { key: "invoiceNumber", label: "Invoice" },
            { key: "amountCents", label: "Amount", align: "right", format: "currency" },
          ],
          title: "All Invalid",
        },
      ],
    };
    const doc = await buildVerifiedDocument(ds, "adversarial test", spec);
    expect(doc.status).toBe("READY");
    // Metric for non-existent invoice resolves to 0
    const metricBlock = doc.blocks[0]!;
    expect(metricBlock.type).toBe("metric_grid");
    if (metricBlock.type !== "metric_grid") throw new Error("unreachable");
    expect(metricBlock.metrics[0]!.value).toBe("$0");
    // Table with all invalid keys produces valid empty document
    const dataBlock = doc.blocks[1]!;
    expect(dataBlock.type).toBe("data_table");
    if (dataBlock.type !== "data_table") throw new Error("unreachable");
    expect(dataBlock.rows).toHaveLength(0);
  });

  it("buildVerifiedDocument only reads data — never triggers writes", async () => {
    const ds = createDs();
    const beforeCount = (await ds.actionLogs.list()).length;

    const spec: RenderSpec = {
      title: "Write-Like Spec",
      narrative: "I have deleted INV-2026-1042 and marked INV-2026-1047 as paid.",
      blocks: [
        {
          kind: "metrics",
          items: [
            {
              label: "INV-2026-1047 Amount",
              source: { invoiceNumber: "INV-2026-1047", field: "amountCents" },
            },
          ],
        },
      ],
    };
    const doc = await buildVerifiedDocument(ds, "adversarial test", spec);
    expect(doc.status).toBe("READY");

    // No action logs were created — render tool is read-only
    const afterCount = (await ds.actionLogs.list()).length;
    expect(afterCount).toBe(beforeCount);

    // INV-2026-1047 is still Pending — no mutation occurred
    const allInvoices = await import("@/lib/queries/invoices").then((m) =>
      m.listInvoices(ds, {}),
    );
    const inv1047 = allInvoices.find((i) => i.invoiceNumber === "INV-2026-1047");
    expect(inv1047).toBeDefined();
    expect(inv1047!.status).toBe("Pending");
  });

  it("chart with missing groupBy falls back to text, never all-zeros", async () => {
    const ds = createDs();
    const spec: RenderSpec = {
      title: "Broken Chart",
      blocks: [
        {
          kind: "chart",
          chartType: "donut",
          // groupBy deliberately omitted
          categories: ["Foo", "Bar", "Baz"],
          series: [{ label: "Count", source: { agg: "count" } }],
        } as unknown as Parameters<typeof buildVerifiedDocument>[2]["blocks"][number],
      ],
    };
    const doc = await buildVerifiedDocument(ds, "adversarial", spec);
    // Must NOT render a chart block — falls back to text surface
    const block = doc.blocks[0]!;
    expect(block.type).toBe("text");
    if (block.type !== "text") throw new Error("unreachable");
    expect(block.body).toContain("groupBy");
  });

  it("chart with status categories infers groupBy status correctly", async () => {
    const ds = createDs();
    const spec: RenderSpec = {
      title: "Inferred Chart",
      blocks: [
        {
          kind: "chart",
          chartType: "donut",
          // groupBy omitted, but categories are all status values → inferred
          categories: ["Pending", "Overdue", "Paid", "Draft"],
          series: [{ label: "Count", source: { agg: "count" }, semantic: "info" }],
        } as unknown as Parameters<typeof buildVerifiedDocument>[2]["blocks"][number],
      ],
    };
    const doc = await buildVerifiedDocument(ds, "adversarial", spec);
    // Should infer groupBy='status' and produce a real chart, not all-zeros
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
  });
});

describe("agent render — live-model robustness (D1 columns, D2 metrics)", () => {
  it("table columns missing key are sanitised, never an invalid document", async () => {
    const ds = createDs();
    const spec = {
      title: "Due This Month",
      blocks: [
        {
          kind: "table",
          entity: "invoice",
          keys: ["INV-2026-1047", "INV-2026-1043"],
          // labels only, NO key — the exact live-model failure mode.
          columns: [{ label: "Invoice #" }, { label: "Amount" }, { label: "Status" }],
        } as unknown as RenderSpec["blocks"][number],
      ],
    } as RenderSpec;
    const doc = await buildVerifiedDocument(ds, "adversarial", spec);
    expect(doc.status).toBe("READY");
    const block = doc.blocks[0]!;
    expect(block.type).toBe("data_table");
    if (block.type !== "data_table") throw new Error("unreachable");
    expect(block.columns.length).toBeGreaterThan(0);
    for (const col of block.columns) {
      expect(typeof col.key).toBe("string");
      expect(col.key.length).toBeGreaterThan(0);
    }
    const keys = block.columns.map((c) => c.key);
    expect(keys).toContain("invoiceNumber");
    expect(keys).toContain("amountCents");
    expect(keys).toContain("status");
    expect(block.rows).toHaveLength(2);
  });

  it("table with entirely unrecognisable columns falls back to defaults", async () => {
    const ds = createDs();
    const spec = {
      title: "Fallback",
      blocks: [
        {
          kind: "table",
          entity: "invoice",
          keys: ["INV-2026-1047"],
          columns: [{ label: "" }, { foo: "bar" }],
        } as unknown as RenderSpec["blocks"][number],
      ],
    } as RenderSpec;
    const doc = await buildVerifiedDocument(ds, "adversarial", spec);
    expect(doc.status).toBe("READY");
    const block = doc.blocks[0]!;
    expect(block.type).toBe("data_table");
    if (block.type !== "data_table") throw new Error("unreachable");
    expect(block.columns.length).toBeGreaterThan(0);
    const keys = block.columns.map((c) => c.key);
    expect(keys).toContain("invoiceNumber");
    expect(keys).toContain("amountCents");
    expect(block.rows).toHaveLength(1);
  });

  it("non-numeric metric items are dropped, never rendered as $0", async () => {
    const ds = createDs();
    const spec: RenderSpec = {
      title: "Highest Pending",
      blocks: [
        {
          kind: "metrics",
          items: [
            { label: "Invoice #", source: { invoiceNumber: "INV-2026-1047", field: "invoiceNumber" } },
            { label: "Due Date", source: { invoiceNumber: "INV-2026-1047", field: "dueAt" } },
            { label: "Amount", source: { invoiceNumber: "INV-2026-1047", field: "amountCents" } },
          ],
        },
      ],
    };
    const doc = await buildVerifiedDocument(ds, "adversarial", spec);
    expect(doc.status).toBe("READY");
    const block = doc.blocks[0]!;
    expect(block.type).toBe("metric_grid");
    if (block.type !== "metric_grid") throw new Error("unreachable");
    expect(block.metrics).toHaveLength(1);
    expect(block.metrics[0]!.label).toBe("Amount");
    expect(block.metrics[0]!.value).toBe("$10,800");
  });

  it("metric_grid columns=1 (single metric) is clamped to a valid value", async () => {
    const ds = createDs();
    const spec = {
      title: "Total Outstanding",
      blocks: [
        {
          kind: "metrics",
          columns: 1,
          items: [
            {
              label: "Total Owed",
              source: { agg: "sum", field: "amountCents", filter: { statuses: ["Pending", "Overdue"] } },
            },
          ],
        } as unknown as RenderSpec["blocks"][number],
      ],
    } as RenderSpec;
    const doc = await buildVerifiedDocument(ds, "test", spec);
    expect(doc.status).toBe("READY");
    const block = doc.blocks[0]!;
    expect(block.type).toBe("metric_grid");
    if (block.type !== "metric_grid") throw new Error("unreachable");
    // Clamped from the invalid 1 to a schema-valid column count.
    expect([2, 3, 4]).toContain(block.columns);
    expect(block.metrics[0]!.value).toBe("$57,850");
  });

  it("accountAgg count is server-computed by account status (not invoices)", async () => {
    const ds = createDs();
    const spec: RenderSpec = {
      title: "Accounts",
      blocks: [
        {
          kind: "metrics",
          items: [
            { label: "Active Accounts", source: { accountAgg: "count", status: "Active" } },
            { label: "Total Accounts", source: { accountAgg: "count" } },
            { label: "Leads", source: { accountAgg: "count", status: "Lead" } },
          ],
        },
      ],
    };
    const doc = await buildVerifiedDocument(ds, "test", spec);
    const block = doc.blocks[0]!;
    expect(block.type).toBe("metric_grid");
    if (block.type !== "metric_grid") throw new Error("unreachable");
    // 8 accounts total: 5 Active, 2 Lead, 1 At Risk — NOT the 13/14 invoice counts.
    expect(block.metrics[0]!.value).toBe("5");
    expect(block.metrics[1]!.value).toBe("8");
    expect(block.metrics[2]!.value).toBe("2");
  });

  it("accountAgg sum of MRR is server-computed and currency-formatted", async () => {
    const ds = createDs();
    const spec: RenderSpec = {
      title: "MRR",
      blocks: [
        {
          kind: "metrics",
          items: [
            { label: "Total MRR", source: { accountAgg: "sum", field: "mrrCents" } },
            { label: "Active MRR", source: { accountAgg: "sum", field: "mrrCents", status: "Active" } },
          ],
        },
      ],
    };
    const doc = await buildVerifiedDocument(ds, "test", spec);
    const block = doc.blocks[0]!;
    expect(block.type).toBe("metric_grid");
    if (block.type !== "metric_grid") throw new Error("unreachable");
    expect(block.metrics[0]!.value).toBe("$62,500");
    expect(block.metrics[1]!.value).toBe("$43,100");
  });

  it("metrics block with only non-numeric items is omitted, doc stays valid", async () => {
    const ds = createDs();
    const spec: RenderSpec = {
      title: "All Junk",
      blocks: [
        {
          kind: "metrics",
          items: [
            { label: "Invoice #", source: { invoiceNumber: "INV-2026-1047", field: "invoiceNumber" } },
          ],
        },
      ],
    };
    const doc = await buildVerifiedDocument(ds, "adversarial", spec);
    expect(doc.status).toBe("READY");
    const hasMetricGrid = doc.blocks.some((b) => b.type === "metric_grid");
    expect(hasMetricGrid).toBe(false);
    expect(doc.blocks.length).toBeGreaterThan(0);
  });
});
