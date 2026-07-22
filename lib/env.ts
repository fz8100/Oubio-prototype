import { z } from "zod";
import { DEFAULT_DEMO_NOW } from "@/lib/config/demo";

const booleanStringSchema = z
  .enum(["true", "false", "1", "0"])
  .transform((value) => value === "true" || value === "1");

const optionalNonEmptyString = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.string().min(1).optional(),
);

const envSchema = z
  .object({
    AWS_ACCESS_KEY_ID: optionalNonEmptyString,
    AWS_SECRET_ACCESS_KEY: optionalNonEmptyString,
    OUBIO_AWS_ACCESS_KEY_ID: optionalNonEmptyString,
    OUBIO_AWS_SECRET_ACCESS_KEY: optionalNonEmptyString,
    DYNAMODB_ENDPOINT: optionalNonEmptyString,
    DEMO_MODE: booleanStringSchema.default("true"),
    FOUNDER_SANDBOX: booleanStringSchema.default("false"),
    DEMO_NOW: z.string().datetime({ offset: true }).default(DEFAULT_DEMO_NOW),
    PLANNER_API_KEY: optionalNonEmptyString,
    DEMO_RESET_TOKEN: optionalNonEmptyString,
  })
  .refine(
    (data) => {
      if (data.FOUNDER_SANDBOX && !data.DEMO_RESET_TOKEN) {
        return false;
      }
      return true;
    },
    {
      message: "DEMO_RESET_TOKEN is required when FOUNDER_SANDBOX is enabled",
    },
  );

export type Env = z.infer<typeof envSchema>;

export function parseEnv(
  source: Readonly<Record<string, string | undefined>> = process.env,
): Env {
  // PLANNER_API_KEY is read via direct `process.env.PLANNER_API_KEY` property
  // access so webpack's DefinePlugin (next.config.ts) inlines the build-time
  // value into the server bundle. Amplify Gen 1 SSR Lambdas do not expose
  // custom env vars in process.env at runtime; without this the planner would
  // fall back to the deterministic parser in production. Falls back to the
  // provided source (used by tests, which pass an explicit object).
  const inlinedPlannerKey = process.env.PLANNER_API_KEY;
  const effectiveSource =
    inlinedPlannerKey && inlinedPlannerKey.length > 0
      ? { ...source, PLANNER_API_KEY: inlinedPlannerKey }
      : source;
  const result = envSchema.safeParse(effectiveSource);
  if (!result.success) {
    const messages = result.error.issues.map(
      (issue) => `  ${issue.path.join(".")}: ${issue.message}`,
    );
    throw new Error(`Invalid environment configuration:\n${messages.join("\n")}`);
  }
  return result.data;
}

let cachedEnv: Env | null = null;

export function getEnv(): Env {
  if (!cachedEnv) {
    cachedEnv = parseEnv();
  }
  return cachedEnv;
}

export function isDemoMode(): boolean {
  return getEnv().DEMO_MODE;
}

export function isFounderSandbox(): boolean {
  return getEnv().FOUNDER_SANDBOX;
}

export function isProductionEnv(): boolean {
  return process.env.NODE_ENV === "production";
}

export function isTestEnv(): boolean {
  return process.env.NODE_ENV === "test";
}

export function getDemoNow(): Date {
  return new Date(getEnv().DEMO_NOW);
}
