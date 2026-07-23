import { describe, it, expect, vi } from "vitest";
import { SessionDataSource } from "@/lib/data-source/session-source";
import { buildSessionState } from "@/lib/session/seed";
import { getAppNow } from "@/lib/dates";
import { runAgent } from "@/lib/agent/engine";
import { executeWriteTool } from "@/lib/agent/writes";
import { getInvoiceByNumber } from "@/lib/queries/invoices";
import { executeDeleteInvoice } from "@/lib/services/delete-invoice";
import { restoreDeletedInvoice } from "@/lib/services/delete-restore";
import { InvoiceUpdateConflictError, updateInvoiceWithLog } from "@/lib/services/invoice-update";
import type { Env } from "@/lib/env";

vi.mock("@/lib/services/invoice-update", async () => {
  const actual = await vi.importActual<typeof import("@/lib/services/invoice-update")>(
    "@/lib/services/invoice-update",
  );
  return {
    ...actual,
    updateInvoiceWithLog: vi.fn().mockImplementation(
      (ds: unknown, input: unknown) =>
        actual.updateInvoiceWithLog(ds as never, input as never),
    ),
  };
});

function createDs(): SessionDataSource {
  return new SessionDataSource(buildSessionState(getAppNow()));
}

function mockFetch(responses: Array<Record<string, unknown>>) {
  let callIndex = 0;
  return vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => {
    const idx = callIndex++;
    if (idx >= responses.length) {
      return new Response(
        JSON.stringify({ choices: [{ message: { content: "", tool_calls: [] } }] }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    return new Response(JSON.stringify(responses[idx]), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as unknown as typeof fetch;
}

function mockEnv(): Env {
  return {
    AWS_ACCESS_KEY_ID: undefined,
    AWS_SECRET_ACCESS_KEY: undefined,
    OUBIO_AWS_ACCESS_KEY_ID: undefined,
    OUBIO_AWS_SECRET_ACCESS_KEY: undefined,
    DYNAMODB_ENDPOINT: undefined,
    DEMO_MODE: true,
    FOUNDER_SANDBOX: false,
    DEMO_NOW: "2026-07-24T12:00:00.000Z",
    PLANNER_API_KEY: "test-mock-key",
    DEMO_RESET_TOKEN: undefined,
  };
}

function stubChoice(
  content: string,
  toolCalls: Array<{ name: string; args: Record<string, unknown> }>,
) {
  return {
    choices: [
      {
        message: {
          content,
          tool_calls: toolCalls.map((tc, i) => ({
            id: `call_${i}`,
            type: "function",
            function: {
              name: tc.name,
              arguments: JSON.stringify(tc.args),
            },
          })),
        },
      },
    ],
  };
}

// ── T4.1: Direct write handler tests ────────────────────────────────────────

describe("agent writes — propose_update_invoice (direct)", () => {
  it("marks INV-2026-1042 as Paid and returns change_receipt with undo", async () => {
    const ds = createDs();
    const before = await getInvoiceByNumber(ds, "INV-2026-1042");
    expect(before).toBeDefined();
    expect(before!.status).toBe("Pending");

    const doc = await executeWriteTool(
      "propose_update_invoice",
      {
        invoiceNumber: "INV-2026-1042",
        changes: { status: "Paid" },
        humanCommand: "mark INV-2026-1042 as paid",
      },
      ds,
    );

    // Verify the result document
    expect(doc.status).toBe("SUCCESS");
    expect(doc.blocks).toHaveLength(1);
    const block = doc.blocks[0]!;
    expect(block.type).toBe("change_receipt");
    if (block.type !== "change_receipt") throw new Error("unreachable");
    expect(block.entityLabel).toBe("INV-2026-1042");
    expect(block.operation).toBe("UPDATE");
    expect(block.undoAvailable).toBe(true);

    // Verify the invoice was actually mutated in the data source
    const after = await getInvoiceByNumber(ds, "INV-2026-1042");
    expect(after).toBeDefined();
    expect(after!.status).toBe("Paid");
  });
});

describe("agent writes — propose_delete_invoice (direct)", () => {
  it("returns delete_confirmation and does NOT delete the invoice", async () => {
    const ds = createDs();
    const before = await getInvoiceByNumber(ds, "INV-2026-1052");
    expect(before).toBeDefined();

    const doc = await executeWriteTool(
      "propose_delete_invoice",
      { invoiceNumber: "INV-2026-1052" },
      ds,
    );

    // Verify the result is a delete_confirmation with AWAITING_CONFIRMATION
    expect(doc.status).toBe("AWAITING_CONFIRMATION");
    expect(doc.blocks).toHaveLength(1);
    const block = doc.blocks[0]!;
    expect(block.type).toBe("delete_confirmation");
    if (block.type !== "delete_confirmation") throw new Error("unreachable");
    expect(block.entityLabel).toBe("INV-2026-1052");
    expect(block.pendingActionId).toBeTruthy();

    // Verify the invoice still exists — NOT deleted
    const after = await getInvoiceByNumber(ds, "INV-2026-1052");
    expect(after).toBeDefined();
    expect(after!.status).toBe("Pending");
    expect(after!.amountCents).toBe(185000);
  });
});

describe("agent writes — propose_update_invoice error surfaces (direct)", () => {
  it("returns record_not_found for non-existent invoice", async () => {
    const ds = createDs();
    const doc = await executeWriteTool(
      "propose_update_invoice",
      {
        invoiceNumber: "INV-9999-9999",
        changes: { status: "Paid" },
        humanCommand: "mark INV-9999-9999 as paid",
      },
      ds,
    );

    const block = doc.blocks[0]!;
    expect(block.type).toBe("error");
    if (block.type !== "error") throw new Error("unreachable");
    expect(block.title).toContain("not found");
  });

  it("returns error surface for no-change update", async () => {
    const ds = createDs();
    const doc = await executeWriteTool(
      "propose_update_invoice",
      {
        invoiceNumber: "INV-2026-1042",
        changes: {},
        humanCommand: "do nothing",
      },
      ds,
    );

    expect(doc.status).toBe("ERROR");
    expect(doc.blocks[0]!.type).toBe("error");
  });

  it("returns conflict surface for version mismatch", async () => {
    const ds = createDs();
    vi.mocked(updateInvoiceWithLog).mockRejectedValueOnce(
      new InvoiceUpdateConflictError(),
    );

    const doc = await executeWriteTool(
      "propose_update_invoice",
      {
        invoiceNumber: "INV-2026-1042",
        changes: { status: "Paid" },
        humanCommand: "mark INV-2026-1042 as paid",
      },
      ds,
    );

    expect(doc.status).toBe("ERROR");
    const block = doc.blocks[0]!;
    expect(block.type).toBe("error");
    if (block.type !== "error") throw new Error("unreachable");
    expect(block.title).toContain("changed");
  });

  it("returns record_not_found for deleting non-existent invoice", async () => {
    const ds = createDs();
    const doc = await executeWriteTool(
      "propose_delete_invoice",
      { invoiceNumber: "INV-9999-9999" },
      ds,
    );

    const block = doc.blocks[0]!;
    expect(block.type).toBe("error");
    if (block.type !== "error") throw new Error("unreachable");
    expect(block.title).toContain("not found");
  });
});

// ── T4.1: Mocked engine tests ───────────────────────────────────────────────

describe("agent writes — read-then-write flow (mocked engine)", () => {
  it("queries highest pending then marks it as Paid", async () => {
    const ds = createDs();
    const fetchMock = mockFetch([
      stubChoice("Finding highest pending", [
        {
          name: "query_invoices",
          args: {
            statuses: ["Pending"],
            sortBy: "amount",
            sortDir: "desc",
            limit: 1,
          },
        },
      ]),
      stubChoice("Marking as paid", [
        {
          name: "propose_update_invoice",
          args: {
            invoiceNumber: "INV-2026-1047",
            changes: { status: "Paid" },
            humanCommand: "mark the largest pending invoice as paid",
          },
        },
      ]),
    ]);

    const doc = await runAgent("mark the largest pending invoice as paid", ds, {
      env: mockEnv(),
      fetchImplementation: fetchMock,
    });

    expect(doc.status).toBe("SUCCESS");
    const block = doc.blocks[0]!;
    expect(block.type).toBe("change_receipt");
    if (block.type !== "change_receipt") throw new Error("unreachable");
    expect(block.entityLabel).toBe("INV-2026-1047");
    expect(block.undoAvailable).toBe(true);

    // Verify the invoice was actually changed in the data source
    const after = await getInvoiceByNumber(ds, "INV-2026-1047");
    expect(after).toBeDefined();
    expect(after!.status).toBe("Paid");
  });

  it("proposes delete and returns AWAITING_CONFIRMATION", async () => {
    const ds = createDs();
    const fetchMock = mockFetch([
      stubChoice("Proposing delete", [
        {
          name: "propose_delete_invoice",
          args: { invoiceNumber: "INV-2026-1052" },
        },
      ]),
    ]);

    const doc = await runAgent("delete INV-2026-1052", ds, {
      env: mockEnv(),
      fetchImplementation: fetchMock,
    });

    expect(doc.status).toBe("AWAITING_CONFIRMATION");
    expect(doc.blocks[0]!.type).toBe("delete_confirmation");

    // Invoice still exists
    const invoice = await getInvoiceByNumber(ds, "INV-2026-1052");
    expect(invoice).toBeDefined();
  });

  it("returns error for multi-write batch attempt", async () => {
    const ds = createDs();
    const fetchMock = mockFetch([
      stubChoice("Batch attempt", [
        {
          name: "propose_update_invoice",
          args: {
            invoiceNumber: "INV-2026-1042",
            changes: { status: "Paid" },
            humanCommand: "mark all as paid",
          },
        },
        {
          name: "propose_update_invoice",
          args: {
            invoiceNumber: "INV-2026-1044",
            changes: { status: "Paid" },
            humanCommand: "mark all as paid",
          },
        },
      ]),
    ]);

    const doc = await runAgent("mark all invoices as paid", ds, {
      env: mockEnv(),
      fetchImplementation: fetchMock,
    });

    expect(doc.status).toBe("ERROR");
    const block = doc.blocks[0]!;
    expect(block.type).toBe("error");
    if (block.type !== "error") throw new Error("unreachable");
    expect(block.title).toContain("Batch");
  });
});

// ── T4.2: Confirm flow intact — agent-proposed delete → execute → undo ─────

describe("agent writes — delete confirm flow (integration)", () => {
  it("proposes delete, executes confirmation, and can be undone", async () => {
    const ds = createDs();

    // Verify invoice exists before delete
    const before = await getInvoiceByNumber(ds, "INV-2026-1052");
    expect(before).toBeDefined();
    expect(before!.status).toBe("Pending");

    // Step 1: Agent proposes the delete → delete_confirmation
    const confirmation = await executeWriteTool(
      "propose_delete_invoice",
      { invoiceNumber: "INV-2026-1052" },
      ds,
    );
    expect(confirmation.status).toBe("AWAITING_CONFIRMATION");
    const block = confirmation.blocks[0]!;
    expect(block.type).toBe("delete_confirmation");
    if (block.type !== "delete_confirmation") throw new Error("unreachable");
    const pendingActionId = block.pendingActionId;
    expect(pendingActionId).toBeTruthy();

    // Invoice still exists after proposal
    const afterProposal = await getInvoiceByNumber(ds, "INV-2026-1052");
    expect(afterProposal).toBeDefined();

    // Step 2: Execute the confirmation (simulating user confirms)
    const receipt = await executeDeleteInvoice(ds, { pendingActionId });
    expect(receipt.actionLogId).toBeTruthy();
    expect(receipt.entityLabel).toBe("INV-2026-1052");
    expect(receipt.undoAvailable).toBe(true);

    // Verify invoice is deleted
    const afterDelete = await getInvoiceByNumber(ds, "INV-2026-1052");
    expect(afterDelete).toBeNull();

    // Step 3: Undo the delete
    const undoResult = await restoreDeletedInvoice(ds, {
      actionLogId: receipt.actionLogId,
    });
    expect(undoResult.entityType).toBe("Invoice");
    expect(undoResult.entityLabel).toBe("INV-2026-1052");
    expect(undoResult.operation).toBe("CREATE");

    // Verify invoice is restored
    const afterRestore = await getInvoiceByNumber(ds, "INV-2026-1052");
    expect(afterRestore).toBeDefined();
    expect(afterRestore!.status).toBe("Pending");
    expect(afterRestore!.amountCents).toBe(185000);
  });

  it("confirm flow through mocked engine returns usable pendingActionId", async () => {
    const ds = createDs();
    const fetchMock = mockFetch([
      stubChoice("Proposing delete", [
        {
          name: "propose_delete_invoice",
          args: { invoiceNumber: "INV-2026-1052" },
        },
      ]),
    ]);

    const doc = await runAgent("delete INV-2026-1052", ds, {
      env: mockEnv(),
      fetchImplementation: fetchMock,
    });

    expect(doc.status).toBe("AWAITING_CONFIRMATION");
    const block = doc.blocks[0]!;
    expect(block.type).toBe("delete_confirmation");
    if (block.type !== "delete_confirmation") throw new Error("unreachable");
    const pendingActionId = block.pendingActionId;
    expect(pendingActionId).toBeTruthy();

    // Execute the confirmation with the unchanged confirm route
    const receipt = await executeDeleteInvoice(ds, { pendingActionId });
    expect(receipt.entityLabel).toBe("INV-2026-1052");
    expect(receipt.undoAvailable).toBe(true);

    // Invoice is gone
    expect(await getInvoiceByNumber(ds, "INV-2026-1052")).toBeNull();

    // Undoable
    const undoResult = await restoreDeletedInvoice(ds, {
      actionLogId: receipt.actionLogId,
    });
    expect(undoResult.entityLabel).toBe("INV-2026-1052");

    // Invoice is back
    const restored = await getInvoiceByNumber(ds, "INV-2026-1052");
    expect(restored).toBeDefined();
    expect(restored!.status).toBe("Pending");
  });
});
