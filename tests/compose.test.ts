import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildSessionState } from "@/lib/session/seed";
import { SessionDataSource } from "@/lib/data-source/session-source";
import type { Env } from "@/lib/env";
import { runReadTool } from "@/lib/planner/compose-tools";
import { runComposePlanner } from "@/lib/services/compose";

const ENV = { PLANNER_API_KEY: "test-key" } as Env;

function ds() {
  return new SessionDataSource(buildSessionState());
}

function chatReply(
  toolCalls: Array<{ name: string; args: unknown; id?: string }>,
): Response {
  return new Response(
    JSON.stringify({
      choices: [
        {
          message: {
            content: "",
            tool_calls: toolCalls.map((c, i) => ({
              id: c.id ?? `call-${i}`,
              type: "function",
              function: { name: c.name, arguments: JSON.stringify(c.args) },
            })),
          },
        },
      ],
    }),
    { status: 200 },
  );
}

describe("compose read tools", () => {
  it("list_invoices filters by status and a set of account names", async () => {
    const result = await runReadTool(
      "list_invoices",
      { statuses: ["Overdue"], accountNames: ["Harbor Health Systems"] },
      ds(),
    );
    // Harbor Health Systems (At Risk) has exactly one overdue invoice.
    expect(result.invoices).toHaveLength(1);
    expect(result.invoices?.[0]?.invoiceNumber).toBe("INV-2026-1043");
  });

  it("list_accounts filters by status", async () => {
    const result = await runReadTool("list_accounts", { status: "At Risk" }, ds());
    expect(result.accounts?.map((a) => a.name)).toEqual(["Harbor Health Systems"]);
  });
});

describe("runComposePlanner", () => {
  beforeEach(() => vi.unstubAllGlobals());

  it("chains list_accounts -> list_invoices -> present into a canvas doc", async () => {
    const fetchMock = vi
      .fn()
      // step 1: model asks for at-risk accounts
      .mockResolvedValueOnce(chatReply([{ name: "list_accounts", args: { status: "At Risk" } }]))
      // step 2: model lists overdue invoices for those accounts
      .mockResolvedValueOnce(
        chatReply([
          {
            name: "list_invoices",
            args: { statuses: ["Overdue"], accountNames: ["Harbor Health Systems"] },
          },
        ]),
      )
      // step 3: model presents the invoice dataset
      .mockResolvedValueOnce(
        chatReply([
          {
            name: "present",
            args: { title: "Overdue invoices for at-risk accounts", dataset: "invoices" },
          },
        ]),
      );

    const doc = await runComposePlanner("overdue invoices for at-risk accounts", ds(), {
      env: ENV,
      fetchImplementation: fetchMock as unknown as typeof fetch,
    });

    expect(doc).not.toBeNull();
    expect(doc?.title).toBe("Overdue invoices for at-risk accounts");
    expect(doc?.status).toBe("READY");
    const table = doc?.blocks.find((b) => b.type === "data_table");
    expect(table?.type).toBe("data_table");
    if (table?.type === "data_table") {
      expect(table.rows).toHaveLength(1);
      expect(table.rows[0]?.invoiceNumber).toBe("INV-2026-1043");
    }
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("returns null when the model never gathers data (fallback to unsupported)", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ choices: [{ message: { content: "no idea" } }] }), {
          status: 200,
        }),
      );

    const doc = await runComposePlanner("do something impossible", ds(), {
      env: ENV,
      fetchImplementation: fetchMock as unknown as typeof fetch,
    });
    expect(doc).toBeNull();
  });

  it("returns null without an API key (no compose attempted)", async () => {
    const doc = await runComposePlanner("anything", ds(), {
      env: {} as Env,
      fetchImplementation: (() => {
        throw new Error("should not be called");
      }) as unknown as typeof fetch,
    });
    expect(doc).toBeNull();
  });
});
