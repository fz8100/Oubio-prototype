import { describe, expect, it } from "vitest";
import { parseEnv } from "@/lib/env";

describe("Environment contract", () => {
  it("uses safe documented defaults", () => {
    const env = parseEnv({});
    expect(env.AWS_REGION).toBe("us-east-1");
    expect(env.DYNAMODB_TABLE_NAME).toBe("oubio-demo");
    expect(env.DEMO_MODE).toBe(true);
    expect(env.FOUNDER_SANDBOX).toBe(false);
    expect(env.DEMO_NOW).toBe("2026-07-18T12:00:00.000Z");
  });

  it.each([
    ["true", true],
    ["1", true],
    ["false", false],
    ["0", false],
  ])("parses boolean string %s", (value, expected) => {
    expect(parseEnv({ DEMO_MODE: value }).DEMO_MODE).toBe(expected);
  });

  it.each(["yes", "treu", "FALSE", "2"])("rejects invalid boolean %s", (value) => {
    expect(() => parseEnv({ DEMO_MODE: value })).toThrow("DEMO_MODE");
  });

  it("rejects invalid datetime values", () => {
    expect(() => parseEnv({ DEMO_NOW: "not-a-date" })).toThrow("DEMO_NOW");
  });

  it("requires reset token only for the founder sandbox", () => {
    expect(() => parseEnv({ FOUNDER_SANDBOX: "true" })).toThrow("DEMO_RESET_TOKEN");
    expect(
      parseEnv({ FOUNDER_SANDBOX: "true", DEMO_RESET_TOKEN: "secret-placeholder" })
        .FOUNDER_SANDBOX,
    ).toBe(true);
  });
});
