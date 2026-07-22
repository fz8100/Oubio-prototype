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
 * When a PLANNER_API_KEY is configured, the LLM is the primary planner.
 * If the LLM fails or returns UNKNOWN, falls back to the deterministic
 * parser for known demo commands.
 *
 * When no API key is available, uses the deterministic parser only
 * (no LLM cost).
 *
 * Returns a validated PlannerResult or throws PlannerInputError for
 * malformed user input.
 */
export async function planRequest(
  input: string,
  options: { env?: Env; fetchImplementation?: typeof fetch } = {},
): Promise<PlannerResult> {
  const env = options.env ?? getEnv();

  // LLM primary path: use the configured planner when an API key is available
  if (env.PLANNER_API_KEY) {
    try {
      const result = await callProviderPlanner(
        input,
        env,
        options.fetchImplementation ?? fetch,
      );

      const validated = plannerResultSchema.safeParse(result);
      if (validated.success && validated.data.intent !== "UNKNOWN") {
        return validated.data;
      }

      // LLM returned UNKNOWN or invalid — fall back to deterministic parser
      const deterministic = parseDemoCommand(input);
      if (deterministic.intent !== "UNKNOWN") {
        return deterministic;
      }

      return unknownPlan("The request could not be understood. Try rephrasing.");
    } catch {
      // LLM call failed — fall back to deterministic parser
      const deterministic = parseDemoCommand(input);
      if (deterministic.intent !== "UNKNOWN") {
        return deterministic;
      }
      return unknownPlan("The request could not be understood. Try rephrasing.");
    }
  }

  // No API key: deterministic parser only
  return parseDemoCommand(input);
}
