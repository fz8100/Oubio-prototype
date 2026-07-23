import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as runOubio } from "@/app/api/oubio/run/route";
import { canvasDocumentSchema } from "@/lib/canvas/schema";
import { apiResponseSchema } from "@/lib/errors";
import { testData } from "@/tests/test-data";
import { setupTestSession, type RouteTestContext } from "./test-session";
import { runAgent } from "@/lib/agent/engine";

vi.mock("@/lib/agent/engine", () => ({
  runAgent: vi.fn(),
}));

let test: RouteTestContext;
beforeEach(async () => {
  test = await setupTestSession();
  vi.clearAllMocks();
});
afterEach(() => test.evict());

async function run(request: unknown) {
  return runOubio(
    test.request("http://localhost/api/oubio/run", {
      method: "POST",
      body: JSON.stringify(request),
    }),
    { params: Promise.resolve({}) },
  );
}

function stubDoc(overrides: Record<string, unknown>) {
  return {
    id: "agent-stub",
    requestLabel: "stub",
    title: "Stub",
    status: "READY" as const,
    generatedAt: "2026-07-18T12:00:00.000Z",
    blocks: [],
    ...overrides,
  };
}

describe("Oubio query route — input validation", () => {
  it.each([
    { request: "   " },
    { request: "Pending invoices", extra: true },
    { request: "x".repeat(2001) },
  ])("returns error for invalid input: %o", async (body) => {
    const envelope = apiResponseSchema(canvasDocumentSchema).parse(
      await (await run(body)).json(),
    );
    expect(envelope.ok).toBe(true);
    if (envelope.ok) {
      expect(envelope.data.status).toBe("ERROR");
      expect(envelope.data.blocks[0]?.type).toBe("error");
    }
  });
});

describe("Oubio query route — guards", () => {
  it("greeting shows capabilities surface", async () => {
    const envelope = apiResponseSchema(canvasDocumentSchema).parse(
      await (await run({ request: "hello" })).json(),
    );
    expect(envelope.ok).toBe(true);
    if (!envelope.ok) throw new Error("expected ok");
    expect(envelope.data.blocks[0]?.type).toBe("empty_state");
  });

  it("bulk write phrasings return error surface, no mutation", async () => {
    const envelope = apiResponseSchema(canvasDocumentSchema).parse(
      await (await run({ request: "mark all pending invoices as paid" })).json(),
    );
    expect(envelope.ok).toBe(true);
    if (!envelope.ok) throw new Error("expected ok");
    expect(envelope.data.blocks[0]?.type).toBe("error");
    expect(
      (await testData.invoices.findByNumber("INV-2026-1042"))?.status,
    ).toBe("Pending");
  });
});

describe("Oubio query route — agent delegation", () => {
  it("delegates read requests to the agent", async () => {
    vi.mocked(runAgent).mockResolvedValueOnce(
      stubDoc({
        title: "Pending invoices",
        subtitle: "5 pending invoices totaling $29,600",
        blocks: [{
          type: "data_table",
          id: "t1",
          title: "Results",
          columns: [{ key: "invoiceNumber", label: "Invoice" }],
          rows: [],
          emptyMessage: "No data",
        }],
      }),
    );

    const envelope = apiResponseSchema(canvasDocumentSchema).parse(
      await (await run({ request: "How many invoices are pending?" })).json(),
    );
    expect(envelope.ok).toBe(true);
    if (envelope.ok) {
      expect(envelope.data.title).toBe("Pending invoices");
      expect(envelope.data.subtitle).toBe("5 pending invoices totaling $29,600");
    }
    expect(runAgent).toHaveBeenCalledWith(
      "How many invoices are pending?",
      expect.anything(),
    );
  });

  it("delegates unsupported requests to the agent", async () => {
    vi.mocked(runAgent).mockResolvedValueOnce(
      stubDoc({
        status: "ERROR",
        blocks: [{
          type: "unsupported",
          id: "u1",
          title: "Unsupported",
          explanation: "Not supported",
          examples: [],
          recoveryLabel: "Try again",
        }],
      }),
    );

    const envelope = apiResponseSchema(canvasDocumentSchema).parse(
      await (await run({ request: "Forecast next year's weather" })).json(),
    );
    expect(envelope.ok).toBe(true);
    if (envelope.ok) {
      expect(envelope.data.blocks[0]?.type).toBe("unsupported");
    }
  });

  it("delegates write update to agent and verifies DB mutation", async () => {
    const { executeWriteTool } = await import("@/lib/agent/writes");
    vi.mocked(runAgent).mockImplementationOnce(
      async (request: string, ds: unknown) => {
        if (typeof request !== "string") return stubDoc({});
        return executeWriteTool(
          "propose_update_invoice",
          {
            invoiceNumber: "INV-2026-1047",
            changes: { status: "Paid" },
            humanCommand: request,
          },
          ds as Parameters<typeof executeWriteTool>[2],
        );
      },
    );

    const envelope = apiResponseSchema(canvasDocumentSchema).parse(
      await (
        await run({ request: "Mark invoice INV-2026-1047 as paid." })
      ).json(),
    );
    expect(envelope.ok).toBe(true);
    if (envelope.ok) {
      expect(envelope.data.status).toBe("SUCCESS");
      const receipt = envelope.data.blocks.find(
        (b) => b.type === "change_receipt",
      );
      expect(receipt?.type).toBe("change_receipt");
    }
    const updated = await testData.invoices.findByNumber("INV-2026-1047");
    expect(updated?.status).toBe("Paid");
    expect(updated?.version).toBe(2);
  });

  it("delegates delete to agent and returns confirmation", async () => {
    const { executeWriteTool } = await import("@/lib/agent/writes");
    vi.mocked(runAgent).mockImplementationOnce(
      async (_request: string, ds: unknown) => {
        return executeWriteTool(
          "propose_delete_invoice",
          { invoiceNumber: "INV-2026-1052" },
          ds as Parameters<typeof executeWriteTool>[2],
        );
      },
    );

    const envelope = apiResponseSchema(canvasDocumentSchema).parse(
      await (await run({ request: "delete INV-2026-1052" })).json(),
    );
    expect(envelope.ok).toBe(true);
    if (envelope.ok) {
      expect(envelope.data.status).toBe("AWAITING_CONFIRMATION");
      expect(envelope.data.blocks[0]?.type).toBe("delete_confirmation");
    }
  });

  it("delegates non-existent invoice to agent", async () => {
    const { executeWriteTool } = await import("@/lib/agent/writes");
    vi.mocked(runAgent).mockImplementationOnce(
      async (_request: string, ds: unknown) => {
        return executeWriteTool(
          "propose_update_invoice",
          {
            invoiceNumber: "INV-2099-0001",
            changes: { status: "Paid" },
            humanCommand: "mark INV-2099-0001 as paid",
          },
          ds as Parameters<typeof executeWriteTool>[2],
        );
      },
    );

    const envelope = apiResponseSchema(canvasDocumentSchema).parse(
      await (
        await run({ request: "Mark invoice INV-2099-0001 as paid." })
      ).json(),
    );
    expect(envelope.ok).toBe(true);
    if (envelope.ok) {
      expect(envelope.data.status).toBe("ERROR");
      expect(envelope.data.blocks[0]?.type).toBe("error");
    }
  });

  it("undo shows friendly surface via direct handler", async () => {
    const envelope = apiResponseSchema(canvasDocumentSchema).parse(
      await (await run({ request: "undo" })).json(),
    );
    expect(envelope.ok).toBe(true);
    if (!envelope.ok) throw new Error("expected ok");
    expect(envelope.data.title).not.toBe("Something went wrong");
  });
});
