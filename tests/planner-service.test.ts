import { describe, expect, it, vi } from "vitest";
import { parseEnv } from "@/lib/env";
import { planRequest } from "@/lib/services/planner";

const configuredEnv = parseEnv({
  AWS_REGION: "us-east-1",
  DYNAMODB_TABLE_NAME: "oubio-demo",
  DEMO_MODE: "false",
  FOUNDER_SANDBOX: "false",
  DEMO_NOW: "2026-07-18T12:00:00.000Z",
  PLANNER_PROVIDER: "openai",
  PLANNER_MODEL: "planner-model",
  PLANNER_API_KEY: "test-key",
});

describe("shared planning service", () => {
  it("uses a configured non-demo planner exactly once and validates its plan", async () => {
    const fetchImplementation = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                tool_calls: [
                  {
                    function: {
                      name: "plan_oubio_request",
                      arguments: JSON.stringify({
                        intent: "QUERY_INVOICES",
                        operation: "list_invoices",
                        arguments: { status: "Pending" },
                        presentationKey: "invoice_status_summary",
                        humanReadable: "Show pending invoices",
                      }),
                    },
                  },
                ],
              },
            },
          ],
        }),
      ),
    );

    await expect(
      planRequest("Find pending invoices", { env: configuredEnv, fetchImplementation }),
    ).resolves.toMatchObject({ intent: "QUERY_INVOICES" });
    expect(fetchImplementation).toHaveBeenCalledOnce();
  });

  it("degrades malformed configured output to UNKNOWN without executing it", async () => {
    const fetchImplementation = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                tool_calls: [
                  {
                    function: {
                      name: "plan_oubio_request",
                      arguments: JSON.stringify({
                        intent: "QUERY_INVOICES",
                        operation: "delete_everything",
                        arguments: {},
                        presentationKey: "invoice_list",
                        humanReadable: "Unsafe",
                      }),
                    },
                  },
                ],
              },
            },
          ],
        }),
      ),
    );
    await expect(
      planRequest("Unsafe request", { env: configuredEnv, fetchImplementation }),
    ).resolves.toMatchObject({ intent: "UNKNOWN" });
    // Called twice: initial + repair retry
    expect(fetchImplementation).toHaveBeenCalledTimes(2);
  });

  it("uses a deterministic demo recognizer without an API call", async () => {
    const demoEnv = parseEnv({
      AWS_REGION: "us-east-1",
      DYNAMODB_TABLE_NAME: "oubio-demo",
      DEMO_MODE: "true",
      FOUNDER_SANDBOX: "false",
      DEMO_NOW: "2026-07-18T12:00:00.000Z",
    });
    const fetchImplementation = vi.fn<typeof fetch>();
    await expect(
      planRequest("How many invoices are pending?", {
        env: demoEnv,
        fetchImplementation,
      }),
    ).resolves.toMatchObject({ intent: "QUERY_INVOICES" });
    expect(fetchImplementation).not.toHaveBeenCalled();
  });
});
