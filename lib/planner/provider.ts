import type { Env } from "@/lib/env";
import { plannerResultSchema, type PlannerResult } from "@/lib/planner/schema";
import { buildSystemPrompt } from "@/lib/planner/prompt";
import { PLANNER_TOOL_SCHEMA, PLANNER_TOOL_NAME } from "@/lib/planner/tool-schema";
import {
  PLANNER_PROVIDER_URL,
  PLANNER_MODEL,
  PLANNER_API_STYLE,
} from "@/lib/planner/config";

function resolveEndpoint(
  provider: string,
  style: string | undefined,
): { url: string; apiStyle: "openai" | "anthropic" } | null {
  const lowered = provider.trim().toLowerCase();
  if (lowered === "openai")
    return { url: "https://api.openai.com/v1/chat/completions", apiStyle: "openai" };
  if (lowered === "anthropic")
    return { url: "https://api.anthropic.com/v1/messages", apiStyle: "anthropic" };
  if (/^https?:\/\//i.test(provider)) {
    const base = provider.replace(/\/$/, "");
    const apiStyle = style === "anthropic" ? "anthropic" : "openai";
    const path = apiStyle === "anthropic" ? "/v1/messages" : "/v1/chat/completions";
    return { url: `${base}${path}`, apiStyle };
  }
  return null;
}

function buildRequest(
  provider: string,
  model: string,
  apiKey: string,
  request: string,
  signal: AbortSignal,
  style: string | undefined,
): { url: string; init: RequestInit } {
  const resolved = resolveEndpoint(provider, style);
  if (!resolved) {
    throw new Error(`Unsupported planner provider: ${provider}`);
  }

  const { url, apiStyle } = resolved;

  if (apiStyle === "anthropic") {
    return {
      url,
      init: {
        method: "POST",
        headers: {
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model,
          max_tokens: 1024,
          temperature: 0,
          system: buildSystemPrompt(),
          messages: [{ role: "user", content: request }],
          tools: [
            {
              name: PLANNER_TOOL_NAME,
              description:
                "Plan an Oubio request by selecting the approved operation and extracting arguments.",
              input_schema: PLANNER_TOOL_SCHEMA,
            },
          ],
          tool_choice: { type: "tool", name: PLANNER_TOOL_NAME },
        }),
        signal,
      },
    };
  }

  return {
    url,
    init: {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        messages: [
          { role: "system", content: buildSystemPrompt() },
          { role: "user", content: request },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: PLANNER_TOOL_NAME,
              description:
                "Plan an Oubio request by selecting the approved operation and extracting arguments.",
              parameters: PLANNER_TOOL_SCHEMA,
            },
          },
        ],
        tool_choice: {
          type: "function",
          function: { name: PLANNER_TOOL_NAME },
        },
      }),
      signal,
    },
  };
}

function extractToolCallFromResponse(
  apiStyle: string,
  parsed: Record<string, unknown>,
): string | null {
  if (apiStyle === "anthropic") {
    const content = parsed["content"];
    if (!Array.isArray(content)) return null;
    for (const block of content) {
      if (
        typeof block === "object" &&
        block !== null &&
        (block as Record<string, unknown>)["type"] === "tool_use" &&
        (block as Record<string, unknown>)["name"] === PLANNER_TOOL_NAME
      ) {
        const input = (block as Record<string, unknown>)["input"];
        return typeof input === "object" && input !== null ? JSON.stringify(input) : null;
      }
    }
    return null;
  }

  const choices = parsed["choices"];
  if (!Array.isArray(choices) || choices.length === 0) return null;
  const first = choices[0];
  if (typeof first !== "object" || first === null) return null;
  const message = (first as Record<string, unknown>)["message"];
  if (typeof message !== "object" || message === null) return null;
  const toolCalls = (message as Record<string, unknown>)["tool_calls"];
  if (!Array.isArray(toolCalls) || toolCalls.length === 0) return null;
  const firstCall = toolCalls[0];
  if (typeof firstCall !== "object" || firstCall === null) return null;
  const fn = (firstCall as Record<string, unknown>)["function"];
  if (typeof fn !== "object" || fn === null) return null;
  const args = (fn as Record<string, unknown>)["arguments"];
  return typeof args === "string" ? args : null;
}

function unknownPlan(message: string): PlannerResult {
  return {
    intent: "UNKNOWN",
    operation: "none",
    arguments: {},
    presentationKey: "unsupported",
    humanReadable: message,
  };
}

function validateAndRepair(
  raw: unknown,
): { success: true; data: PlannerResult } | { success: false; error: string } {
  const result = plannerResultSchema.safeParse(raw);
  if (result.success) return result;

  if (typeof raw === "object" && raw !== null) {
    const obj = raw as Record<string, unknown>;
    const repaired = { ...obj };

    const intentMap: Record<string, string> = {
      QUERY_INVOICES:
        obj["status"] !== undefined ? "invoice_status_summary" : "invoice_list",
      COMPARE_INVOICES: "invoice_comparison",
      CREATE_INVOICE_FORM: "invoice_create_form",
      UPDATE_INVOICE: "invoice_action_receipt",
      DELETE_INVOICE: "invoice_delete_confirmation",
      UNDO: "undo_result",
      UNKNOWN: "unsupported",
    };
    const intent = String(obj["intent"] ?? "");
    if (intentMap[intent] && obj["presentationKey"] !== intentMap[intent]) {
      repaired["presentationKey"] = intentMap[intent];
    }

    if (intent === "UNKNOWN") {
      repaired["operation"] = "none";
      repaired["arguments"] = {};
    }

    const retry = plannerResultSchema.safeParse(repaired);
    if (retry.success) return retry;
  }

  return { success: false, error: result.error.message };
}

export async function callProviderPlanner(
  request: string,
  env: Env,
  fetchImpl: typeof fetch,
): Promise<PlannerResult> {
  const { PLANNER_API_KEY } = env;

  if (!PLANNER_API_KEY) {
    return unknownPlan("No configured planner could resolve this request.");
  }

  if (!resolveEndpoint(PLANNER_PROVIDER_URL, PLANNER_API_STYLE)) {
    return unknownPlan("The configured planner provider is unsupported.");
  }

  try {
    const { url, init } = buildRequest(
      PLANNER_PROVIDER_URL,
      PLANNER_MODEL,
      PLANNER_API_KEY,
      request,
      AbortSignal.timeout(15_000),
      PLANNER_API_STYLE,
    );

    const response = await fetchImpl(url, init);
    if (!response.ok) {
      return unknownPlan("The configured planner was unavailable.");
    }

    const envelope: unknown = await response.json();
    if (typeof envelope !== "object" || envelope === null) {
      return unknownPlan("The configured planner returned no plan.");
    }

    const content = extractToolCallFromResponse(
      PLANNER_API_STYLE,
      envelope as Record<string, unknown>,
    );
    if (!content) {
      return unknownPlan("The configured planner returned no plan.");
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(content);
    } catch {
      return unknownPlan("The configured planner returned an invalid plan.");
    }

    const validated = validateAndRepair(parsedJson);
    if (validated.success) return validated.data;

    try {
      const repairReq = buildRequest(
        PLANNER_PROVIDER_URL,
        PLANNER_MODEL,
        PLANNER_API_KEY,
        `Your previous plan_oubio_request output was invalid: ${validated.error}. Please correct it and return a valid plan for: ${request}`,
        AbortSignal.timeout(15_000),
        PLANNER_API_STYLE,
      );
      const repairResponse = await fetchImpl(repairReq.url, repairReq.init);
      if (!repairResponse.ok) {
        return unknownPlan("The configured planner produced an invalid plan.");
      }
      const repairEnvelope: unknown = await repairResponse.json();
      if (typeof repairEnvelope !== "object" || repairEnvelope === null) {
        return unknownPlan("The configured planner produced an invalid plan.");
      }
      const repairContent = extractToolCallFromResponse(
        PLANNER_API_STYLE,
        repairEnvelope as Record<string, unknown>,
      );
      if (!repairContent) {
        return unknownPlan("The configured planner produced an invalid plan.");
      }
      let repairJson: unknown;
      try {
        repairJson = JSON.parse(repairContent);
      } catch {
        return unknownPlan("The configured planner produced an invalid plan.");
      }
      const repairValidated = plannerResultSchema.safeParse(repairJson);
      return repairValidated.success
        ? repairValidated.data
        : unknownPlan("The configured planner produced an invalid plan.");
    } catch {
      return unknownPlan("The configured planner produced an invalid plan.");
    }
  } catch {
    return unknownPlan("The configured planner could not resolve this request.");
  }
}
