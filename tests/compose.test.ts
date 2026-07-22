import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildSessionState } from "@/lib/session/seed";
import { SessionDataSource } from "@/lib/data-source/session-source";
import type { Env } from "@/lib/env";
import { runReadTool } from "@/lib/planner/compose-tools";
import { runComposePlanner, composeComposedSummarySurface } from "@/lib/services/compose";
import { canvasDocumentSchema } from "@/lib/canvas/schema";

const ENV = { PLANNER_API_KEY: "test-key" } as Env;
function ds() { return new SessionDataSource(buildSessionState()); }
function chatReply(toolCalls: Array<{ name: string; args: unknown; id?: string }>): Response {
  return new Response(JSON.stringify({ choices: [{ message: { content: "", tool_calls: toolCalls.map((c, i) => ({ id: c.id ?? `call-${i}`, type: "function", function: { name: c.name, arguments: JSON.stringify(c.args) } })) } }] }), { status: 200 });
}

describe("compose read tools", () => {
  it("list_invoices filters by status and a set of account names", async () => {
    const result = await runReadTool("list_invoices", { statuses: ["Overdue"], accountNames: ["Harbor Health Systems"] }, ds());
    expect(result.invoices).toHaveLength(1);
    expect(result.invoices?.[0]?.invoiceNumber).toBe("INV-2026-1043");
  });
  it("list_accounts filters by status", async () => {
    const result = await runReadTool("list_accounts", { status: "At Risk" }, ds());
    expect(result.accounts?.map((a) => a.name)).toEqual(["Harbor Health Systems"]);
  });
  it("summarize_invoices for outstanding (Pending+Overdue) returns 9 / $57,850", async () => {
    const result = await runReadTool("summarize_invoices", { statuses: ["Pending", "Overdue"] }, ds());
    expect(result.summary?.count).toBe(9);
    expect(result.summary?.totalCents).toBe(5_785_000);
  });
  it("rank_accounts_by_outstanding limit 3 returns 3 accounts in correct order", async () => {
    const result = await runReadTool("rank_accounts_by_outstanding", { limit: 3 }, ds());
    expect(result.accounts).toHaveLength(3);
    expect(result.accounts?.map((a) => a.name)).toEqual(["Harbor Health Systems", "Nova Retail", "Summit Freight"]);
    expect(result.accounts?.[0]?.openInvoiceAmountCents).toBe(1_795_000);
  });
  it("rank_accounts_by_outstanding without limit returns all accounts sorted", async () => {
    const result = await runReadTool("rank_accounts_by_outstanding", {}, ds());
    const accts = result.accounts!;
    expect(accts.length).toBe(8);
    expect(accts[0]!.name).toBe("Harbor Health Systems");
    expect(accts[7]!.openInvoiceAmountCents).toBe(0);
  });
  it("list_invoices applies accountNames AND minimumAmountCents together (T4)", async () => {
    const result = await runReadTool("list_invoices", { minimumAmountCents: 500_000, accountNames: ["Acme Robotics", "Northstar Labs", "Summit Freight", "Orbit Foods", "Nova Retail"] }, ds());
    expect(result.invoices).toHaveLength(6);
    expect(result.invoices!.reduce((s, i) => s + i.amountCents, 0)).toBe(4_935_000);
  });
  it("R5: list_invoices with dueFrom/dueTo (July 2026) returns exactly 10 July-due invoices", async () => {
    const result = await runReadTool("list_invoices", { dueFrom: "2026-07-01", dueTo: "2026-07-31" }, ds());
    expect(result.invoices).toHaveLength(10);
    expect(result.invoices!.map((i) => i.invoiceNumber).sort()).toEqual(["INV-2026-1042", "INV-2026-1043", "INV-2026-1044", "INV-2026-1046", "INV-2026-1047", "INV-2026-1048", "INV-2026-1049", "INV-2026-1051", "INV-2026-1053", "INV-2026-1054"]);
  });
  it("R5: list_invoices with statuses:Overdue + dueTo:2026-07-10 returns exactly 3", async () => {
    const result = await runReadTool("list_invoices", { statuses: ["Overdue"], dueTo: "2026-07-10" }, ds());
    expect(result.invoices).toHaveLength(3);
    expect(result.invoices!.map((i) => i.invoiceNumber).sort()).toEqual(["INV-2026-1043", "INV-2026-1048", "INV-2026-1054"]);
  });
  it("summarize_invoices for Paid returns 4 / $25,300", async () => {
    const result = await runReadTool("summarize_invoices", { statuses: ["Paid"] }, ds());
    expect(result.summary?.count).toBe(4);
    expect(result.summary?.totalCents).toBe(2_530_000);
  });
  it("composeComposedSummarySurface produces a valid canvas document", () => {
    const summary = { count: 9, totalCents: 5_785_000, breakdown: [{ status: "Pending", count: 5, totalCents: 2_960_000 }, { status: "Overdue", count: 4, totalCents: 2_825_000 }] };
    const doc = composeComposedSummarySurface("test request", "Outstanding balance", summary);
    expect(doc.title).toBe("Outstanding balance");
    expect(doc.status).toBe("READY");
    expect(canvasDocumentSchema.safeParse(doc).success).toBe(true);
    const metrics = doc.blocks.find((b) => b.type === "metric_grid");
    expect(metrics?.type).toBe("metric_grid");
    if (metrics?.type !== "metric_grid") throw new Error("expected metric_grid");
    expect(metrics.metrics.find((m) => m.label === "Total")?.value).toBe("$57,850");
  });
});

describe("runComposePlanner", () => {
  beforeEach(() => vi.unstubAllGlobals());

  it("chains list_accounts -> list_invoices -> present into a canvas doc", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(chatReply([{ name: "list_accounts", args: { status: "At Risk" } }]))
      .mockResolvedValueOnce(chatReply([{ name: "list_invoices", args: { statuses: ["Overdue"], accountNames: ["Harbor Health Systems"] } }]))
      .mockResolvedValueOnce(chatReply([{ name: "present", args: { title: "Overdue invoices for at-risk accounts", dataset: "invoices" } }]));
    const doc = await runComposePlanner("overdue invoices for at-risk accounts", ds(), { env: ENV, fetchImplementation: fetchMock as unknown as typeof fetch });
    expect(doc).not.toBeNull();
    if (!doc) throw new Error("null doc");
    expect(doc.title).toBe("Overdue invoices for at-risk accounts");
    expect(doc.status).toBe("READY");
    const table = doc.blocks.find((b) => b.type === "data_table");
    expect(table?.type).toBe("data_table");
    if (table?.type !== "data_table") throw new Error("no table");
    expect(table.rows).toHaveLength(1);
    expect(table.rows[0]?.invoiceNumber).toBe("INV-2026-1043");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("returns null when the model never gathers data (fallback to unsupported)", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ choices: [{ message: { content: "no idea" } }] }), { status: 200 }));
    const doc = await runComposePlanner("do something impossible", ds(), { env: ENV, fetchImplementation: fetchMock as unknown as typeof fetch });
    expect(doc).toBeNull();
  });

  it("returns null without an API key (no compose attempted)", async () => {
    const doc = await runComposePlanner("anything", ds(), { env: {} as Env, fetchImplementation: (() => { throw new Error("should not be called"); }) as unknown as typeof fetch });
    expect(doc).toBeNull();
  });

  it("summarize_invoices -> present(dataset:summary) returns metric_grid with $57,850", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(chatReply([{ name: "summarize_invoices", args: { statuses: ["Pending", "Overdue"] } }]))
      .mockResolvedValueOnce(chatReply([{ name: "present", args: { title: "Outstanding balance", dataset: "summary" } }]));
    const doc = await runComposePlanner("what is our total outstanding balance", ds(), { env: ENV, fetchImplementation: fetchMock as unknown as typeof fetch });
    expect(doc).not.toBeNull();
    if (!doc) throw new Error("null doc");
    expect(doc.title).toBe("Outstanding balance");
    expect(doc.status).toBe("READY");
    const metrics = doc.blocks.find((b) => b.type === "metric_grid");
    expect(metrics?.type).toBe("metric_grid");
    if (metrics?.type !== "metric_grid") throw new Error("no metrics");
    expect(metrics.metrics.find((m) => m.label === "Total")?.value).toBe("$57,850");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("rank -> present(accounts) returns ranked account list with Harbor first", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(chatReply([{ name: "rank_accounts_by_outstanding", args: { limit: 3 } }]))
      .mockResolvedValueOnce(chatReply([{ name: "present", args: { title: "Top 3 accounts", dataset: "accounts" } }]));
    const doc = await runComposePlanner("top 3 accounts by outstanding balance", ds(), { env: ENV, fetchImplementation: fetchMock as unknown as typeof fetch });
    expect(doc).not.toBeNull();
    if (!doc) throw new Error("null doc");
    expect(doc.title).toBe("Top 3 accounts");
    const table = doc.blocks.find((b) => b.type === "data_table");
    expect(table?.type).toBe("data_table");
    if (table?.type !== "data_table") throw new Error("no table");
    expect(table.rows).toHaveLength(3);
    expect(table.rows[0]?.name).toBe("Harbor Health Systems");
  });

  it("T5: pending+active accounts compose flow returns 4 invoices / $26,850", async () => {
    const active = ["Acme Robotics", "Northstar Labs", "Summit Freight", "Orbit Foods", "Nova Retail"];
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(chatReply([{ name: "list_accounts", args: { status: "Active" } }]))
      .mockResolvedValueOnce(chatReply([{ name: "list_invoices", args: { statuses: ["Pending"], accountNames: active } }]))
      .mockResolvedValueOnce(chatReply([{ name: "present", args: { title: "Pending invoices for active accounts", dataset: "invoices" } }]));
    const doc = await runComposePlanner("pending invoices for active accounts", ds(), { env: ENV, fetchImplementation: fetchMock as unknown as typeof fetch });
    expect(doc).not.toBeNull();
    if (!doc) throw new Error("null doc");
    const table = doc.blocks.find((b) => b.type === "data_table");
    expect(table?.type).toBe("data_table");
    if (table?.type !== "data_table") throw new Error("no table");
    expect(table.rows).toHaveLength(4);
    expect(table.rows.map((r) => r.accountName as string)).not.toContain("Harbor Health Systems");
    const grid = doc.blocks.find((b) => b.type === "metric_grid");
    expect(grid?.type).toBe("metric_grid");
    if (grid?.type !== "metric_grid") throw new Error("no grid");
    expect(grid.metrics.find((m) => m.label === "Total")?.value).toBe("$26,850");
  });

  it("R1: Wayne Enterprises → noMatchingAccounts=true, unmatchedAccountNames present", async () => {
    const result = await runReadTool("list_invoices", { accountNames: ["Wayne Enterprises"] }, ds());
    expect(result.noMatchingAccounts).toBe(true);
    expect(result.unmatchedAccountNames).toEqual(["Wayne Enterprises"]);
    expect(result.invoices).toHaveLength(0);
  });
  it("R1: Orbit Foods + Pending → noMatchingAccounts=false (account exists, no Pending invoices)", async () => {
    const result = await runReadTool("list_invoices", { statuses: ["Pending"], accountNames: ["Orbit Foods"] }, ds());
    expect(result.noMatchingAccounts).toBe(false);
    expect(result.invoices).toHaveLength(0);
  });
  it("R1: Orbit Foods alone → noMatchingAccounts=false, 2 Paid invoices returned", async () => {
    const result = await runReadTool("list_invoices", { accountNames: ["Orbit Foods"] }, ds());
    expect(result.noMatchingAccounts).toBe(false);
    expect(result.invoices).toHaveLength(2);
    for (const inv of result.invoices!) { expect(inv.status).toBe("Paid"); }
  });
});
