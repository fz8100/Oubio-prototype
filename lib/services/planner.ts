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
 * In DEMO_MODE, uses deterministic parser first, then falls back to
 * configured planner for non-demo commands.
 *
 * In normal mode, uses the configured LLM planner exclusively.
 *
 * Returns a validated PlannerResult or throws PlannerInputError for
 * malformed user input.
 */
export async function planRequest(
  input: string,
  options: { env?: Env; fetchImplementation?: typeof fetch } = {},
): Promise<PlannerResult> {
  const env = options.env ?? getEnv();

  // DEMO_MODE: try deterministic parser first
  if (env.DEMO_MODE) {
    const deterministic = parseDemoCommand(input);
    // If deterministic parser matched something (even UNKNOWN for out-of-scope),
    // return it directly. UNKNOWN from parser means truly unrecognized.
    if (
      deterministic.intent !== "UNKNOWN" ||
      !env.PLANNER_PROVIDER ||
      !env.PLANNER_MODEL ||
      !env.PLANNER_API_KEY
    ) {
      return deterministic;
    }
    // Only fall through to LLM if deterministic returned UNKNOWN AND a provider is configured
  }

  // Non-DEMO_MODE or DEMO_MODE with LLM fallback: call configured planner
  const result = await callProviderPlanner(
    input,
    env,
    options.fetchImplementation ?? fetch,
  );

  // Validate the planner result with Zod
  const validated = plannerResultSchema.safeParse(result);
  if (!validated.success) {
    return unknownPlan("The configured planner returned an invalid plan.");
  }

  return validated.data;
}
