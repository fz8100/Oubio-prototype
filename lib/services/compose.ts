/**
 * Compositional (multi-step) read planner.
 *
 * Fallback used only when the single-shot planner returns UNKNOWN. It runs a
 * bounded agentic tool-use loop: the model calls read-only tools (which map to
 * existing query primitives), observes the results, and may chain further
 * calls before rendering the answer with `present`. This lets one request span
 * multiple capabilities (e.g. "overdue invoices for at-risk accounts") without
 * a bespoke server branch — the model composes the primitives.
 *
 * Read-only by design: there are no write tools, so no execution/undo/
 * confirmation concerns. Returns null to fall back to the unsupported surface.
 */
import type { DataSource } from "@/lib/data-source";
import { getEnv, type Env } from "@/lib/env";
import type { CanvasDocument } from "@/lib/canvas/schema";
import { canvasDocumentSchema } from "@/lib/canvas/schema";
import { composeRecordNotFoundSurface } from "@/lib/canvas/composers";
import { PLANNER_MODEL, PLANNER_PROVIDER_URL, PLANNER_API_STYLE } from "@/lib/planner/config";
import type { InvoiceRow } from "@/lib/queries/invoices";
import type { AccountRow } from "@/lib/queries/accounts";
import { formatCentsCompact } from "@/lib/money";
import { generatedAt, nextId } from "@/lib/canvas/composers-shared";
import { getAppNow, serializeDateOnly, startOfUtcMonth, startOfNextUtcMonth } from "@/lib/dates";
import {
  COMPOSE_TOOLS,
  runReadTool,
  composeComposedInvoiceSurface,
  composeComposedAccountSurface,
  type InvoiceSummary,
} from "@/lib/planner/compose-tools";

const MAX_STEPS = 5;
const CALL_TIMEOUT_MS = 15_000;

interface ToolCall {
  id: string;
  type: string;
  function: { name: string; arguments: string };
}

interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
}

function buildComposeSystemPrompt(): string {
  const now = getAppNow();
  const today = serializeDateOnly(now);
  const monthStart = serializeDateOnly(startOfUtcMonth(now));
  const monthEnd = serializeDateOnly(
    new Date(startOfNextUtcMonth(now).getTime() - 86400000),
  );
  return [
    "You are Oubio's data analyst. Answer the user's request by calling the",
    "provided READ-ONLY tools to gather data, then call `present` exactly once",
    "to render the result.",
    "",
    `Current date: ${today} (${now.toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}).`,
    `Current month: ${monthStart} to ${monthEnd}.`,
    "",
    "Guidance:",
    "- You may call tools multiple times and combine their results. To find",
    "  invoices for accounts with a certain status, first call list_accounts to",
    "  get the matching account names, then call list_invoices with those",
    "  accountNames.",
    "- Use list_invoices for invoice data, list_accounts for account/customer",
    "  data, get_dashboard_metrics for high-level totals.",
    "- Apply status filters precisely: 'overdue' means status Overdue only;",
    "  'pending' means Pending only; 'outstanding', 'unpaid', 'owed' and 'owe'",
    "  mean Pending and Overdue together; 'paid' means Paid.",
    "- Date phrases: 'due this month' means dueFrom:\"" + monthStart + "\" dueTo:\"" + monthEnd + "\";",
    "  'overdue by N days' means compute dueTo from today minus N; 'due this",
    "  week'/'due soon' means compute date bounds from today. Always pass",
    "  explicit dueFrom/dueTo as YYYY-MM-DD strings.",
    "- For ranking questions (top N accounts, who owes most/least), call",
    "  `rank_accounts_by_outstanding` then `present` with `dataset:\"accounts\"`.",
    "- CRITICAL: Apply ALL constraints in the request; never drop one. If a",
    "  query has both an account/status filter and an amount filter, both must",
    "  appear in the final `list_invoices` call. Example: 'invoices for active",
    "  accounts over $5,000' → first call `list_accounts(status:\"Active\")` to",
    "  get names, then call `list_invoices({ accountNames: [...names...],",
    "  minimumAmountCents: 500000 })` with both filters in ONE call.",
    "- For questions about aggregates (how much, total, how many, what's the",
    "  balance, what are we owed), call `summarize_invoices` instead of",
    "  `list_invoices`. Then call `present` with `dataset:\"summary\"`. The",
    "  server will compute and render the numbers — do NOT supply your own.",
    "- Never invent data; only use values returned by tools.",
    "- When you have enough data, call `present` with a concise descriptive",
    "  title and the dataset (invoices, accounts, or summary) that best answers",
    "  the request.",
    "- These tools are READ-ONLY. If the request requires creating, updating, or",
    "  deleting data, do not attempt it — call present is not applicable; simply",
    "  stop (the request will be handled elsewhere).",
  ].join("\n");
}

function chatEndpoint(): string | null {
  if (PLANNER_API_STYLE !== "openai") return null;
  const lowered = PLANNER_PROVIDER_URL.trim().toLowerCase();
  if (lowered === "openai") return "https://api.openai.com/v1/chat/completions";
  if (/^https?:\/\//i.test(PLANNER_PROVIDER_URL)) {
    return `${PLANNER_PROVIDER_URL.replace(/\/$/, "")}/v1/chat/completions`;
  }
  return null;
}

async function callChat(
  messages: ChatMessage[],
  apiKey: string,
  fetchImpl: typeof fetch,
): Promise<{ content: string; tool_calls?: ToolCall[] } | null> {
  const url = chatEndpoint();
  if (!url) return null;
  try {
    const response = await fetchImpl(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: PLANNER_MODEL,
        temperature: 0,
        messages,
        tools: COMPOSE_TOOLS,
        tool_choice: "auto",
      }),
      signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const json: unknown = await response.json();
    const message = (json as { choices?: Array<{ message?: unknown }> })?.choices?.[0]
      ?.message;
    if (typeof message !== "object" || message === null) return null;
    const m = message as { content?: unknown; tool_calls?: unknown };
    return {
      content: typeof m.content === "string" ? m.content : "",
      tool_calls: Array.isArray(m.tool_calls) ? (m.tool_calls as ToolCall[]) : undefined,
    };
  } catch {
    return null;
  }
}

function parseArgs(raw: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(raw);
    return typeof parsed === "object" && parsed !== null
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function finalize(doc: CanvasDocument): CanvasDocument | null {
  return canvasDocumentSchema.safeParse(doc).success ? doc : null;
}

export async function runComposePlanner(
  request: string,
  ds: DataSource,
  options: { env?: Env; fetchImplementation?: typeof fetch } = {},
): Promise<CanvasDocument | null> {
  const env = options.env ?? getEnv();
  if (!env.PLANNER_API_KEY) return null;
  const fetchImpl = options.fetchImplementation ?? fetch;

  const messages: ChatMessage[] = [
    { role: "system", content: buildComposeSystemPrompt() },
    { role: "user", content: request },
  ];

  let latestInvoices: InvoiceRow[] | null = null;
  let latestAccounts: AccountRow[] | null = null;
  let latestSummary: InvoiceSummary | null = null;
  let noMatchingAccounts = false;
  let unmatchedAccountNames: string[] = [];

  for (let step = 0; step < MAX_STEPS; step++) {
    const reply = await callChat(messages, env.PLANNER_API_KEY, fetchImpl);
    if (!reply) return null;

    const toolCalls = reply.tool_calls;
    if (!toolCalls || toolCalls.length === 0) return null;

    messages.push({
      role: "assistant",
      content: reply.content,
      tool_calls: toolCalls,
    });

    for (const call of toolCalls) {
      const name = call.function.name;
      const args = parseArgs(call.function.arguments);

      if (name === "present") {
        const title = typeof args.title === "string" ? args.title : "Results";
        if (args.dataset === "summary" && latestSummary) {
          return finalize(composeComposedSummarySurface(request, title, latestSummary));
        }
        if (args.dataset === "invoices" && latestInvoices) {
          if (noMatchingAccounts && latestInvoices.length === 0) {
            const label = unmatchedAccountNames.length > 0 ? unmatchedAccountNames.join(", ") : request;
            return finalize(composeRecordNotFoundSurface(label));
          }
          return finalize(composeComposedInvoiceSurface(request, title, latestInvoices));
        }
        if (args.dataset === "accounts" && latestAccounts) {
          return finalize(composeComposedAccountSurface(request, title, latestAccounts));
        }
        return null;
      }

      const result = await runReadTool(name, args, ds);
      if (result.invoices) latestInvoices = result.invoices;
      if (result.accounts) latestAccounts = result.accounts;
      if (result.summary) latestSummary = result.summary;
      if (result.noMatchingAccounts !== undefined) noMatchingAccounts = result.noMatchingAccounts;
      if (result.unmatchedAccountNames !== undefined) unmatchedAccountNames = result.unmatchedAccountNames;
      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: result.content,
      });
    }
  }

  return null;
}

export function composeComposedSummarySurface(
  requestLabel: string,
  title: string,
  summary: InvoiceSummary,
): CanvasDocument {
  return {
    id: nextId("compose"),
    requestLabel,
    title,
    subtitle: `${summary.count} invoice${summary.count === 1 ? "" : "s"} totaling ${formatCentsCompact(summary.totalCents)}`,
    status: "READY",
    generatedAt: generatedAt(),
    blocks: [
      {
        type: "metric_grid",
        id: "compose-metrics",
        columns: 2,
        metrics: [
          {
            label: "Invoices",
            value: String(summary.count),
            icon: "invoice",
            semantic: "info",
          },
          {
            label: "Total",
            value: formatCentsCompact(summary.totalCents),
            icon: "dollar",
            semantic: "neutral",
          },
        ],
      },
      ...(summary.breakdown.length > 1
        ? [
            {
              type: "data_table" as const,
              id: "compose-breakdown",
              title: "Breakdown by status",
              columns: [
                { key: "status", label: "Status", format: "status" as const },
                { key: "count", label: "Count" },
                {
                  key: "amount",
                  label: "Amount",
                  align: "right" as const,
                  format: "currency" as const,
                },
              ],
              rows: summary.breakdown.map((b) => ({
                status: b.status,
                count: b.count,
                amount: b.totalCents,
              })),
              emptyMessage: "No data available.",
              footer: { label: "Total", value: formatCentsCompact(summary.totalCents) },
            },
          ]
        : []),
    ],
  };
}
