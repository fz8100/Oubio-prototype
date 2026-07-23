import type { DataSource } from "@/lib/data-source";
import type { CanvasDocument } from "@/lib/canvas/schema";
import type { InvoiceRow } from "@/lib/queries/invoices";
import type { AccountRow } from "@/lib/queries/accounts";
import { listInvoices } from "@/lib/queries/invoices";
import { listAccounts } from "@/lib/queries/accounts";
import { formatCentsCompact } from "@/lib/money";
import { generatedAt, nextId } from "@/lib/canvas/composers-shared";
import { canvasDocumentSchema } from "@/lib/canvas/schema";
import { executeReadTool } from "@/lib/agent/tools";
import {
  getInvoiceField,
  getAccountField,
  invoiceFieldLabel,
  accountFieldLabel,
  metricIcon,
  inferGroupBy,
  sanitizeTableColumns,
  isMetricSourceResolvable,
} from "@/lib/agent/render-helpers";
import type {
  MetricItem,
  RenderBlock,
  RenderTableBlock,
  RenderChartBlock,
  RenderSpec,
} from "@/lib/agent/render-types";

export type {
  MetricItem,
  RenderBlock,
  RenderTableBlock,
  RenderChartBlock,
  AnyRenderBlock,
  RenderSpec,
} from "@/lib/agent/render-types";

async function resolveMetricValue(
  ds: DataSource,
  source: MetricItem["source"],
): Promise<{ value: number; label: string; isCount: boolean }> {
  if ("invoiceNumber" in source) {
    const all = await listInvoices(ds, {});
    const inv = all.find(
      (i) => i.invoiceNumber.toLowerCase() === source.invoiceNumber.toLowerCase(),
    );
    const value = inv ? getInvoiceField(inv, source.field) : 0;
    return { value, label: invoiceFieldLabel(source.field), isCount: false };
  }
  if ("accountName" in source) {
    const all = await listAccounts(ds, {});
    const acc = all.find(
      (a) => a.name.toLowerCase() === source.accountName.toLowerCase(),
    );
    const value = acc ? getAccountField(acc, source.field) : 0;
    const isCount = source.field === "openInvoiceCount";
    return { value, label: accountFieldLabel(source.field), isCount };
  }
  const result = await executeReadTool(
    "aggregate_invoices",
    { metric: source.agg, field: source.field ?? "amountCents", filter: source.filter ?? {} },
    ds,
  );
  const isCount = source.agg === "count";
  return { value: result.aggregate?.value ?? 0, label: source.field ?? "amountCents", isCount };
}

async function buildMetricGridBlock(
  ds: DataSource,
  block: RenderBlock,
): Promise<CanvasDocument["blocks"][number] | null> {
  // Drop metric items that point at a non-numeric field — they would render a
  // misleading "$0". If nothing resolvable remains, skip the block entirely
  // (metric_grid requires at least one metric).
  const resolvableItems = block.items.filter((item) =>
    isMetricSourceResolvable(item.source),
  );
  if (resolvableItems.length === 0) return null;

  const values = await Promise.all(
    resolvableItems.map(async (item) => {
      const resolved = await resolveMetricValue(ds, item.source);
      return { label: item.label, value: resolved.value, isCount: resolved.isCount };
    }),
  );
  return {
    type: "metric_grid",
    id: nextId("agent-metrics"),
    columns: block.columns ?? 2,
    metrics: values.map((v) => ({
      label: v.label,
      value: v.isCount ? String(v.value) : formatCentsCompact(v.value),
      icon: metricIcon(v.isCount ? "openInvoiceCount" : "amountCents"),
      semantic: "info" as const,
    })),
  };
}

async function buildTableBlock(
  ds: DataSource,
  block: RenderTableBlock,
): Promise<CanvasDocument["blocks"][number]> {
  const allInvoices = block.entity === "invoice" ? await listInvoices(ds, {}) : [];
  const allAccounts = block.entity === "account" ? await listAccounts(ds, {}) : [];

  // Model-supplied columns may omit the required `key`; sanitise them to valid
  // known keys (falling back to defaults) so the table can never produce an
  // invalid canvas document.
  const columns = sanitizeTableColumns(block.entity, block.columns);

  let rows: Array<Record<string, string | number | null>>;
  const unknownKeys: string[] = [];

  if (block.entity === "invoice") {
    const invoiceByNumber = new Map(
      allInvoices.map((inv) => [inv.invoiceNumber.toLowerCase(), inv]),
    );
    const matched: InvoiceRow[] = [];
    for (const key of block.keys) {
      const inv = invoiceByNumber.get(key.toLowerCase());
      if (inv) {
        matched.push(inv);
      } else {
        unknownKeys.push(key);
      }
    }
    rows = matched.map((inv) => {
      const row: Record<string, string | number | null> = {};
      for (const col of columns) {
        switch (col.key) {
          case "invoiceNumber": row[col.key] = inv.invoiceNumber; break;
          case "accountName": row[col.key] = inv.accountName; break;
          case "amountCents": row[col.key] = inv.amountCents; break;
          case "status": row[col.key] = inv.status; break;
          case "dueAt": row[col.key] = inv.dueAt.toISOString(); break;
          case "issuedAt": row[col.key] = inv.issuedAt.toISOString(); break;
          case "description": row[col.key] = inv.description; break;
          default: row[col.key] = null;
        }
      }
      return row;
    });
  } else {
    const accountByName = new Map(
      allAccounts.map((acc) => [acc.name.toLowerCase(), acc]),
    );
    const matched: AccountRow[] = [];
    for (const key of block.keys) {
      const acc = accountByName.get(key.toLowerCase());
      if (acc) {
        matched.push(acc);
      } else {
        unknownKeys.push(key);
      }
    }
    rows = matched.map((acc) => {
      const row: Record<string, string | number | null> = {};
      for (const col of columns) {
        switch (col.key) {
          case "name": row[col.key] = acc.name; break;
          case "status": row[col.key] = acc.status; break;
          case "ownerName": row[col.key] = acc.ownerName; break;
          case "plan": row[col.key] = acc.plan; break;
          case "mrrCents": row[col.key] = acc.mrrCents; break;
          case "openInvoiceCount": row[col.key] = acc.openInvoiceCount; break;
          case "openInvoiceAmountCents": row[col.key] = acc.openInvoiceAmountCents; break;
          default: row[col.key] = null;
        }
      }
      return row;
    });
  }

  const totalCents = rows.reduce((sum, row) => {
    const amt = row.amountCents ?? row.openInvoiceAmountCents;
    return sum + (typeof amt === "number" ? amt : 0);
  }, 0);

  let subtitle: string | undefined;
  if (unknownKeys.length > 0) {
    const label = unknownKeys.length === 1 ? "key" : "keys";
    subtitle = `${unknownKeys.length} unknown ${label} omitted: ${unknownKeys.join(", ")}`;
  }

  return {
    type: "data_table",
    id: nextId("agent-table"),
    title: block.title ?? `${rows.length} result${rows.length === 1 ? "" : "s"}`,
    ...(subtitle ? { subtitle } : {}),
    columns: columns.map((c) => ({
      key: c.key,
      label: c.label,
      align: c.align,
      format: c.format,
    })),
    rows,
    emptyMessage: block.emptyMessage ?? "No matching records.",
    ...(totalCents > 0 && block.footerLabel
      ? { footer: { label: block.footerLabel, value: formatCentsCompact(totalCents) } }
      : {}),
  };
}

async function buildChartBlock(
  ds: DataSource,
  block: RenderChartBlock,
): Promise<CanvasDocument["blocks"][number]> {
  let groupBy = block.groupBy as string | undefined;
  if (!groupBy || (groupBy !== "status" && groupBy !== "account")) {
    groupBy = inferGroupBy(block.categories) ?? undefined;
  }
  if (!groupBy) {
    return {
      type: "text",
      id: nextId("agent-chart-fallback"),
      body: "Chart could not be rendered: a valid groupBy dimension (status or account) is required.",
      tone: "neutral" as const,
    };
  }

  const seriesGroups: Array<{ label: string; groups: Map<string, number> }> = [];
  for (const series of block.series) {
    const result = await executeReadTool(
      "aggregate_invoices",
      {
        metric: series.source.agg,
        field: series.source.field ?? "amountCents",
        groupBy,
        filter: series.source.filter ?? {},
      },
      ds,
    );
    const groupMap = new Map<string, number>();
    for (const g of result.aggregate?.groups ?? []) {
      groupMap.set(g.key, g.value);
    }
    seriesGroups.push({ label: series.label, groups: groupMap });
  }

  const data: Array<Record<string, string | number>> = [];
  for (const category of block.categories) {
    const point: Record<string, string | number> = { category };
    for (const sg of seriesGroups) {
      point[sg.label] = sg.groups.get(category) ?? 0;
    }
    data.push(point);
  }
  return {
    type: "chart",
    id: nextId("agent-chart"),
    title: block.title ?? "Chart",
    chartType: block.chartType,
    data,
    categoryKey: "category",
    series: block.series.map((s) => ({
      key: s.label,
      label: s.label,
      semantic: s.semantic ?? ("info" as const),
    })),
  };
}

export async function buildVerifiedDocument(
  ds: DataSource,
  request: string,
  spec: RenderSpec,
): Promise<CanvasDocument> {
  const resolvedBlocks: CanvasDocument["blocks"] = [];

  if (spec.narrative) {
    resolvedBlocks.push({
      type: "text",
      id: nextId("agent-note"),
      body: spec.narrative,
      tone: "neutral",
    });
  }

  for (const block of spec.blocks) {
    if (block.kind === "metrics") {
      const metricBlock = await buildMetricGridBlock(ds, block);
      if (metricBlock) resolvedBlocks.push(metricBlock);
    } else if (block.kind === "table") {
      resolvedBlocks.push(await buildTableBlock(ds, block));
    } else if (block.kind === "chart") {
      resolvedBlocks.push(await buildChartBlock(ds, block));
    } else if (block.kind === "note") {
      resolvedBlocks.push({
        type: "text",
        id: nextId("agent-note"),
        body: block.text,
        tone: "neutral",
      });
    }
  }

  // Every block may have been dropped (e.g. a metrics-only spec whose items were
  // all non-numeric). Guarantee a non-empty, valid document.
  if (resolvedBlocks.length === 0) {
    resolvedBlocks.push({
      type: "text",
      id: nextId("agent-note"),
      body: "No displayable results were produced for this request.",
      tone: "neutral",
    });
  }

  const doc: CanvasDocument = {
    id: nextId("agent"),
    requestLabel: request,
    title: spec.title,
    subtitle: spec.subtitle,
    status: "READY",
    generatedAt: generatedAt(),
    blocks: resolvedBlocks,
  };

  const validated = canvasDocumentSchema.safeParse(doc);
  if (!validated.success) {
    throw new Error(
      `Render produced invalid canvas document: ${validated.error.message}`,
    );
  }
  return validated.data;
}
