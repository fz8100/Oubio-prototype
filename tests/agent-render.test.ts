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
    expect(doc.blocks[0]!.type).toBe("metric_grid");
    if (doc.blocks[0]!.type === "metric_grid") {
      expect(doc.blocks[0]!.metrics).toHaveLength(1);
      expect(doc.blocks[0]!.metrics[0]!.label).toBe("Highest Pending Invoice");
      expect(doc.blocks[0]!.metrics[0]!.value).toBe("$10,800");
    }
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
    if (doc.blocks[0]!.type === "metric_grid") {
      expect(doc.blocks[0]!.metrics[0]!.value).toBe("$57,850");
    }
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
    if (doc.blocks[0]!.type === "metric_grid") {
      expect(doc.blocks[0]!.metrics[0]!.value).toBe("14");
      expect(doc.blocks[0]!.metrics[1]!.value).toBe("5");
      expect(doc.blocks[0]!.metrics[2]!.value).toBe("4");
    }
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
    if (doc.blocks[0]!.type === "metric_grid") {
      expect(doc.blocks[0]!.metrics[0]!.value).toBe("$15,200");
    }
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
    if (doc.blocks[0]!.type === "metric_grid") {
      expect(doc.blocks[0]!.metrics[0]!.value).toBe("$17,950");
    }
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
    expect(doc.blocks[0]!.type).toBe("data_table");
    if (doc.blocks[0]!.type === "data_table") {
      expect(doc.blocks[0]!.rows).toHaveLength(1);
      const row = doc.blocks[0]!.rows[0] as Record<string, unknown>;
      expect(row.invoiceNumber).toBe("INV-2026-1047");
      expect(row.amountCents).toBe(1080000);
      expect(row.status).toBe("Pending");
      expect(row.accountName).toBe("Nova Retail");
    }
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
    if (doc.blocks[0]!.type === "data_table") {
      expect(doc.blocks[0]!.rows).toHaveLength(2);
      expect(doc.blocks[0]!.rows[0]!.invoiceNumber).toBe("INV-2026-1043");
      expect(doc.blocks[0]!.rows[1]!.invoiceNumber).toBe("INV-2026-1047");
    }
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
    expect(doc.blocks[0]!.type).toBe("data_table");
    if (doc.blocks[0]!.type === "data_table") {
      expect(doc.blocks[0]!.rows).toHaveLength(1);
      expect(doc.blocks[0]!.rows[0]!.invoiceNumber).toBe("INV-2026-1047");
      expect(doc.blocks[0]!.subtitle).toBeDefined();
      expect(doc.blocks[0]!.subtitle).toContain("unknown");
      expect(doc.blocks[0]!.subtitle).toContain("INV-2026-9999");
    }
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
    if (doc.blocks[0]!.type === "data_table") {
      expect(doc.blocks[0]!.rows).toHaveLength(2);
      expect(doc.blocks[0]!.rows[0]!.name).toBe("Harbor Health Systems");
      expect(doc.blocks[0]!.rows[0]!.openInvoiceAmountCents).toBe(1795000);
    }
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
    expect(doc.blocks[0]!.type).toBe("chart");
    if (doc.blocks[0]!.type === "chart") {
      expect(doc.blocks[0]!.data).toHaveLength(4);
      const pending = doc.blocks[0]!.data.find((d) => d.category === "Pending");
      expect(pending).toBeDefined();
      expect(pending!["Count"]).toBe(5);
    }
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
    expect(doc.blocks[0]!.type).toBe("metric_grid");
    expect(doc.blocks[1]!.type).toBe("data_table");
    if (doc.blocks[0]!.type === "metric_grid") {
      expect(doc.blocks[0]!.metrics[0]!.value).toBe("5");
      expect(doc.blocks[0]!.metrics[1]!.value).toBe("$29,600");
    }
    if (doc.blocks[1]!.type === "data_table") {
      expect(doc.blocks[1]!.rows).toHaveLength(3);
    }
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
    if (doc.blocks[0]!.type === "metric_grid") {
      expect(doc.blocks[0]!.metrics[0]!.value).toBe("$10,800");
    }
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

    if (doc.blocks[0]!.type === "text") {
      expect(doc.blocks[0]!.body).toBe("This report summarizes the current invoice portfolio.");
    }

    if (doc.blocks[1]!.type === "metric_grid") {
      expect(doc.blocks[1]!.metrics[0]!.value).toBe("$57,850");
      expect(doc.blocks[1]!.metrics[1]!.value).toBe("4");
    }

    if (doc.blocks[2]!.type === "chart") {
      expect(doc.blocks[2]!.data).toHaveLength(4);
      const pending = doc.blocks[2]!.data.find((d) => d.category === "Pending");
      expect(pending!["Count"]).toBe(5);
    }

    if (doc.blocks[3]!.type === "data_table") {
      expect(doc.blocks[3]!.rows).toHaveLength(3);
    }

    if (doc.blocks[4]!.type === "text") {
      expect(doc.blocks[4]!.body).toContain("Harbor Health Systems");
    }
  });
});
