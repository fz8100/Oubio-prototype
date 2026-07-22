import { getEnv, type Env } from "@/lib/env";
import { parseDemoCommand } from "@/lib/demo-parser";
import { plannerResultSchema, type PlannerResult } from "@/lib/planner/schema";
import { callProviderPlanner } from "@/lib/planner/provider";

export { PlannerInputError } from "@/lib/demo-parser";

function unknownPlan(message: string): PlannerResult {
  return {
    intent: "UNKNOWN",
    operation: "none",
    arguments: {},
    presentationKey: "unsupported",
    humanReadable: message,
  };
}

/**
 * Plan a user request.
 *
 * When a PLANNER_API_KEY is configured, the LLM is the sole planner.
 * If the LLM fails or returns UNKNOWN, the request is shown as unsupported
 * — no deterministic fallback.
 *
 * When no API key is available, uses the deterministic parser only
 * (no LLM cost).
 */
export async function planRequest(
  input: string,
  options: { env?: Env; fetchImplementation?: typeof fetch } = {},
): Promise<PlannerResult> {
  const env = options.env ?? getEnv();

  if (env.PLANNER_API_KEY) {
    try {
      const result = await callProviderPlanner(
        input,
        env,
        options.fetchImplementation ?? fetch,
      );

      const validated = plannerResultSchema.safeParse(result);
      if (validated.success) {
        return validated.data;
      }

      return unknownPlan("The configured planner produced an invalid plan. Try rephrasing.");
    } catch {
      return unknownPlan("The configured planner could not resolve this request. Try rephrasing.");
    }
  }

  // No API key: deterministic parser only
  return parseDemoCommand(input);
}
