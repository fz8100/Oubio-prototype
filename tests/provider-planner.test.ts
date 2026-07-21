import { describe, expect, it, vi } from "vitest";
import { callProviderPlanner } from "@/lib/planner/provider";
import { parseEnv } from "@/lib/env";

const configuredEnv = parseEnv({
  AWS_REGION: "us-east-1",
  DYNAMODB_TABLE_NAME: "oubio-demo",
  DEMO_MODE: "false",
  FOUNDER_SANDBOX: "false",
  DEMO_NOW: "2026-07-18T12:00:00.000Z",
  PLANNER_PROVIDER: "openai",
  PLANNER_MODEL: "test-model",
  PLANNER_API_KEY: "test-key",
});

function mockToolCallResponse(args: Record<string, unknown>) {
  return new Response(
    JSON.stringify({
      choices: [
        {
          message: {
            tool_calls: [
              {
                function: {
                  name: "plan_oubio_request",
                  arguments: JSON.stringify(args),
                },
              },
            ],
          },
        },
      ],
    }),
  );
}

describe("provider planner", () => {
  it("returns UNKNOWN when no provider is configured", async () => {
    const env = parseEnv({
      AWS_REGION: "us-east-1",
      DYNAMODB_TABLE_NAME: "oubio-demo",
      DEMO_MODE: "false",
      FOUNDER_SANDBOX: "false",
      DEMO_NOW: "2026-07-18T12:00:00.000Z",
    });
    const fetchImpl = vi.fn<typeof fetch>();
    const result = await callProviderPlanner("test", env, fetchImpl);
    expect(result.intent).toBe("UNKNOWN");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("returns UNKNOWN for unsupported provider type", async () => {
    const env = parseEnv({
      AWS_REGION: "us-east-1",
      DYNAMODB_TABLE_NAME: "oubio-demo",
      DEMO_MODE: "false",
      FOUNDER_SANDBOX: "false",
      DEMO_NOW: "2026-07-18T12:00:00.000Z",
      PLANNER_PROVIDER: "unsupported",
      PLANNER_MODEL: "test",
      PLANNER_API_KEY: "test",
    });
    const fetchImpl = vi.fn<typeof fetch>();
    const result = await callProviderPlanner("test", env, fetchImpl);
    expect(result.intent).toBe("UNKNOWN");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("calls OpenAI-compatible endpoint and parses tool call response", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
      mockToolCallResponse({
        intent: "QUERY_INVOICES",
        operation: "list_invoices",
        arguments: { status: "Pending" },
        presentationKey: "invoice_status_summary",
        humanReadable: "Show pending invoices",
      }),
    );

    const result = await callProviderPlanner(
      "Show pending invoices",
      configuredEnv,
      fetchImpl,
    );
    expect(result.intent).toBe("QUERY_INVOICES");
    expect(result.operation).toBe("list_invoices");
    expect(result.presentationKey).toBe("invoice_status_summary");
    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it("repairs presentationKey mismatch", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
      mockToolCallResponse({
        intent: "COMPARE_INVOICES",
        operation: "compare_invoice_statuses",
        arguments: { statuses: ["Paid", "Overdue"] },
        presentationKey: "invoice_list",
        humanReadable: "Compare",
      }),
    );

    const result = await callProviderPlanner(
      "Compare paid and overdue",
      configuredEnv,
      fetchImpl,
    );
    expect(result.intent).toBe("COMPARE_INVOICES");
    expect(result.presentationKey).toBe("invoice_comparison");
    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it("returns UNKNOWN when API responds with error status", async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("{}", { status: 500 }));

    const result = await callProviderPlanner("test", configuredEnv, fetchImpl);
    expect(result.intent).toBe("UNKNOWN");
  });

  it("returns UNKNOWN when response has no tool calls", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: "just text, no tool" } }],
        }),
      ),
    );

    const result = await callProviderPlanner("test", configuredEnv, fetchImpl);
    expect(result.intent).toBe("UNKNOWN");
  });

  it("returns UNKNOWN on network failure", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockRejectedValue(new Error("Network error"));

    const result = await callProviderPlanner("test", configuredEnv, fetchImpl);
    expect(result.intent).toBe("UNKNOWN");
  });

  it("returns UNKNOWN when response is not valid JSON", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(new Response("not-json"));

    const result = await callProviderPlanner("test", configuredEnv, fetchImpl);
    expect(result.intent).toBe("UNKNOWN");
  });

  it("calls Anthropic endpoint with correct headers", async () => {
    const anthropicEnv = parseEnv({
      AWS_REGION: "us-east-1",
      DYNAMODB_TABLE_NAME: "oubio-demo",
      DEMO_MODE: "false",
      FOUNDER_SANDBOX: "false",
      DEMO_NOW: "2026-07-18T12:00:00.000Z",
      PLANNER_PROVIDER: "anthropic",
      PLANNER_MODEL: "claude-model",
      PLANNER_API_KEY: "claude-key",
      PLANNER_API_STYLE: "anthropic" as const,
    });

    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          content: [
            {
              type: "tool_use",
              name: "plan_oubio_request",
              input: {
                intent: "QUERY_INVOICES",
                operation: "list_invoices",
                arguments: {},
                presentationKey: "invoice_list",
                humanReadable: "test",
              },
            },
          ],
        }),
      ),
    );

    const result = await callProviderPlanner("test", anthropicEnv, fetchImpl);
    expect(result.intent).toBe("QUERY_INVOICES");
    expect(fetchImpl).toHaveBeenCalledOnce();
    const callArgs = fetchImpl.mock.calls[0];
    if (!callArgs) throw new Error("Expected fetch to be called");
    expect(callArgs[0]).toBe("https://api.anthropic.com/v1/messages");
    expect((callArgs[1] as RequestInit).headers).toMatchObject({
      "x-api-key": "claude-key",
      "anthropic-version": "2023-06-01",
    });
  });
});
