import type { DataSource } from "@/lib/data-source";
import type { CanvasDocument } from "@/lib/canvas/schema";
import { getEnv, type Env } from "@/lib/env";
import { PLANNER_MODEL, PLANNER_PROVIDER_URL, PLANNER_API_STYLE } from "@/lib/planner/config";
import { generatedAt, nextId } from "@/lib/canvas/composers-shared";
import { buildSystemPrompt } from "@/lib/agent/prompt";
import { ALL_AGENT_TOOL_SCHEMAS, executeReadTool } from "@/lib/agent/tools";
import { isWriteTool, executeWriteTool } from "@/lib/agent/writes";
import { buildVerifiedDocument, type RenderSpec } from "@/lib/agent/render";
import { composeOutOfScopeSurface } from "@/lib/canvas/composers";

const MAX_STEPS = 8;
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

export interface AgentOptions {
  env?: Env;
  fetchImplementation?: typeof fetch;
  maxSteps?: number;
  callTimeoutMs?: number;
  /** Total LLM call attempts per step (1 = no retry). Default 3. */
  maxLlmAttempts?: number;
  /** Base backoff between LLM retries in ms (scaled by attempt). Default 400. */
  llmRetryDelayMs?: number;
}

const MAX_LLM_ATTEMPTS = 3;
const LLM_RETRY_DELAY_MS = 400;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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

type ChatReply = { content: string; tool_calls?: ToolCall[] };
type ChatAttempt =
  | { ok: true; reply: ChatReply }
  | { ok: false; retryable: boolean };

async function callChatOnce(
  messages: ChatMessage[],
  apiKey: string,
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<ChatAttempt> {
  const url = chatEndpoint();
  if (!url) return { ok: false, retryable: false };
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
        tools: [...ALL_AGENT_TOOL_SCHEMAS],
        tool_choice: "auto",
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      // Rate limits (429) and server errors (5xx) are transient — retry.
      // Other 4xx (bad request/auth) will not improve on retry.
      const retryable = response.status === 429 || response.status >= 500;
      return { ok: false, retryable };
    }
    const json: unknown = await response.json();
    const message = (json as { choices?: Array<{ message?: unknown }> })?.choices?.[0]
      ?.message;
    if (typeof message !== "object" || message === null) {
      return { ok: false, retryable: true };
    }
    const m = message as { content?: unknown; tool_calls?: unknown };
    return {
      ok: true,
      reply: {
        content: typeof m.content === "string" ? m.content : "",
        tool_calls: Array.isArray(m.tool_calls) ? (m.tool_calls as ToolCall[]) : undefined,
      },
    };
  } catch {
    // Network error or timeout (AbortSignal) — transient, retry.
    return { ok: false, retryable: true };
  }
}

async function callChat(
  messages: ChatMessage[],
  apiKey: string,
  fetchImpl: typeof fetch,
  timeoutMs: number,
  maxAttempts: number,
  retryDelayMs: number,
): Promise<ChatReply | null> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const result = await callChatOnce(messages, apiKey, fetchImpl, timeoutMs);
    if (result.ok) return result.reply;
    if (!result.retryable || attempt === maxAttempts) return null;
    if (retryDelayMs > 0) await sleep(retryDelayMs * attempt);
  }
  return null;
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

function composeErrorDoc(title: string, explanation: string): CanvasDocument {
  return {
    id: nextId("agent-error"),
    requestLabel: title,
    title: "Something went wrong",
    subtitle: explanation,
    status: "ERROR",
    generatedAt: generatedAt(),
    blocks: [
      {
        type: "error",
        id: "agent-error-block",
        code: "AGENT_ERROR",
        title,
        explanation,
        recoveryLabel: "Try rephrasing your request.",
        retryable: true,
      },
    ],
  };
}

export async function runAgent(
  request: string,
  ds: DataSource,
  options: AgentOptions = {},
): Promise<CanvasDocument> {
  const env = options.env ?? getEnv();
  if (!env.PLANNER_API_KEY) {
    return composeErrorDoc(
      "No API key configured",
      "The agent requires a PLANNER_API_KEY to process requests.",
    );
  }
  const fetchImpl = options.fetchImplementation ?? fetch;
  const maxSteps = options.maxSteps ?? MAX_STEPS;
  const callTimeout = options.callTimeoutMs ?? CALL_TIMEOUT_MS;
  const maxLlmAttempts = options.maxLlmAttempts ?? MAX_LLM_ATTEMPTS;
  const retryDelayMs = options.llmRetryDelayMs ?? LLM_RETRY_DELAY_MS;

  const systemNow = env.DEMO_NOW ? new Date(env.DEMO_NOW) : undefined;

  const messages: ChatMessage[] = [
    { role: "system", content: buildSystemPrompt(systemNow) },
    { role: "user", content: request },
  ];

  for (let step = 0; step < maxSteps; step++) {
    const reply = await callChat(
      messages,
      env.PLANNER_API_KEY,
      fetchImpl,
      callTimeout,
      maxLlmAttempts,
      retryDelayMs,
    );
    if (!reply) {
      return composeErrorDoc(
        "LLM request failed",
        "The model did not return a valid response. Please try again.",
      );
    }

    const toolCalls = reply.tool_calls;
    if (!toolCalls || toolCalls.length === 0) {
      // Model responded with prose but no tool calls — render as graceful
      // text surface, not an error. Genuine transport failures (callChat
      // returning null) and step-cap remain ERROR surfaces.
      const body =
        reply.content && reply.content.trim().length > 0
          ? reply.content.trim()
          : "I can only help with invoices and accounts. Please try rephrasing your request.";
      return {
        id: nextId("agent-text"),
        requestLabel: request,
        title: "Response",
        status: "READY" as const,
        generatedAt: generatedAt(),
        blocks: [
          {
            type: "text" as const,
            id: nextId("agent-text-block"),
            body,
            tone: "neutral" as const,
          },
        ],
      };
    }

    messages.push({
      role: "assistant",
      content: reply.content,
      tool_calls: toolCalls,
    });

    // Detect write-proposal tools — stop the loop and execute deterministically.
    const writeCalls = toolCalls.filter(
      (c) => c.function?.name && isWriteTool(c.function.name),
    );
    if (writeCalls.length > 1) {
      return composeErrorDoc(
        "Batch writes not supported",
        "Only one invoice can be modified per request. Please specify a single invoice.",
      );
    }
    if (writeCalls.length === 1) {
      const call = writeCalls[0]!;
      const name = call.function!.name;
      const args = parseArgs(call.function!.arguments ?? "{}");
      try {
        return await executeWriteTool(name, args, ds);
      } catch (error) {
        return composeErrorDoc(
          "Write failed",
          error instanceof Error
            ? error.message
            : "The write operation could not be completed.",
        );
      }
    }

    for (const call of toolCalls) {
      if (!call.function?.name) continue;
      const name = call.function.name;
      const args = parseArgs(call.function.arguments ?? "{}");

      if (name === "out_of_scope") {
        return composeOutOfScopeSurface(request);
      }

      if (name === "render") {
        const spec = args as unknown as RenderSpec;
        if (!spec.title || !Array.isArray(spec.blocks)) {
          return composeErrorDoc(
            "Invalid render spec",
            "The model produced an invalid render specification.",
          );
        }
        try {
          return await buildVerifiedDocument(ds, request, spec);
        } catch (error) {
          return composeErrorDoc(
            "Render failed",
            error instanceof Error
              ? error.message
              : "The render tool could not produce a valid canvas document.",
          );
        }
      }

      const knownToolNames = new Set<string>(
        ALL_AGENT_TOOL_SCHEMAS.map((t) => t.function.name),
      );
      if (!knownToolNames.has(name)) {
        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: JSON.stringify({ error: `Unknown tool: ${name}` }),
        });
        continue;
      }

      const result = await executeReadTool(name, args, ds);
      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: result.content,
      });
    }
  }

  return composeErrorDoc(
    "Step limit reached",
    `The agent did not complete within ${maxSteps} steps. Please try a more specific request.`,
  );
}
