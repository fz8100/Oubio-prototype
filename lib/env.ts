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
    AWS_REGION: z.string().min(1).default("us-east-1"),
    AWS_ACCESS_KEY_ID: optionalNonEmptyString,
    AWS_SECRET_ACCESS_KEY: optionalNonEmptyString,
    DYNAMODB_TABLE_NAME: z.string().min(1).default("oubio-demo"),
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
  const result = envSchema.safeParse(source);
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

export function getDynamoTableName(): string {
  return getEnv().DYNAMODB_TABLE_NAME;
}

export function getAwsRegion(): string {
  return getEnv().AWS_REGION;
}
