import { getEnv, type Env } from "@/lib/env";
import { parseDemoCommand } from "@/lib/demo-parser";
import { plannerResultSchema, type PlannerResult } from "@/lib/planner/schema";

const plannerResponseSchema = plannerResultSchema;

function unknownPlan(message: string): PlannerResult {
  return {
    intent: "UNKNOWN",
    operation: "none",
    arguments: {},
    presentationKey: "unsupported",
    humanReadable: message,
  };
}

function plannerEndpoint(provider: string): string | null {
  if (provider === "openai") return "https://api.openai.com/v1/chat/completions";
  if (/^https:\/\//i.test(provider)) {
    return `${provider.replace(/\/$/, "")}/v1/chat/completions`;
  }
  return null;
}

async function callConfiguredPlanner(
  request: string,
  env: Env,
  fetchImplementation: typeof fetch,
): Promise<PlannerResult> {
  const { PLANNER_PROVIDER, PLANNER_MODEL, PLANNER_API_KEY } = env;
  if (!PLANNER_PROVIDER || !PLANNER_MODEL || !PLANNER_API_KEY) {
    return unknownPlan("No configured planner could resolve this request.");
  }
  const endpoint = plannerEndpoint(PLANNER_PROVIDER);
  if (!endpoint) return unknownPlan("The configured planner provider is unsupported.");

  try {
    const response = await fetchImplementation(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${PLANNER_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: PLANNER_MODEL,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "Return one JSON PlannerResult only. Choose an approved invoice operation or UNKNOWN. Never return URLs, SQL, code, HTML, JSX, or markdown. Use integer cents. Do not claim execution occurred. Server policy decides execution and confirmation.",
          },
          { role: "user", content: request },
        ],
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) return unknownPlan("The configured planner was unavailable.");

    const envelope: unknown = await response.json();
    const content = extractPlannerContent(envelope);
    if (!content) return unknownPlan("The configured planner returned no plan.");
    const parsedJson: unknown = JSON.parse(content);
    const parsedPlan = plannerResponseSchema.safeParse(parsedJson);
    return parsedPlan.success
      ? parsedPlan.data
      : unknownPlan("The configured planner returned an invalid plan.");
  } catch {
    return unknownPlan("The configured planner could not resolve this request.");
  }
}

function extractPlannerContent(value: unknown): string | null {
  if (!value || typeof value !== "object" || !("choices" in value)) return null;
  const choices = Reflect.get(value, "choices");
  if (!Array.isArray(choices) || !choices[0] || typeof choices[0] !== "object") {
    return null;
  }
  const message = Reflect.get(choices[0], "message");
  if (!message || typeof message !== "object") return null;
  const content = Reflect.get(message, "content");
  return typeof content === "string" ? content : null;
}

export async function planRequest(
  input: string,
  options: { env?: Env; fetchImplementation?: typeof fetch } = {},
): Promise<PlannerResult> {
  const env = options.env ?? getEnv();
  if (env.DEMO_MODE) {
    const deterministic = parseDemoCommand(input);
    if (deterministic.intent !== "UNKNOWN") return deterministic;
  }
  return callConfiguredPlanner(input, env, options.fetchImplementation ?? fetch);
}
