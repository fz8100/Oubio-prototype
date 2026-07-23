import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as runOubio } from "@/app/api/oubio/run/route";
import { POST as confirmOubio } from "@/app/api/oubio/confirm/[pendingActionId]/route";
import { POST as cancelOubio } from "@/app/api/oubio/cancel/[pendingActionId]/route";
import { canvasDocumentSchema, type CanvasDocument } from "@/lib/canvas/schema";
import { apiResponseSchema } from "@/lib/errors";
import { testData } from "./test-data";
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
afterAll(async () => {});

async function run(request: unknown) {
  return runOubio(
    test.request("http://localhost/api/oubio/run", {
      method: "POST",
      body: JSON.stringify(request),
    }),
    { params: Promise.resolve({}) },
  );
}

async function confirm(pendingActionId: string) {
  return confirmOubio(
    test.request(
      `http://localhost/api/oubio/confirm/${encodeURIComponent(pendingActionId)}`,
      {
        method: "POST",
        body: JSON.stringify({ pendingActionId, acknowledged: true }),
      },
    ),
    { params: Promise.resolve({ pendingActionId }) },
  );
}

async function cancel(pendingActionId: string) {
  return cancelOubio(
    test.request(
      `http://localhost/api/oubio/cancel/${encodeURIComponent(pendingActionId)}`,
      { method: "POST" },
    ),
    { params: Promise.resolve({ pendingActionId }) },
  );
}

function extractDocument(response: Response): Promise<CanvasDocument> {
  return response.json().then((payload: unknown) => {
    const envelope = apiResponseSchema(canvasDocumentSchema).parse(payload);
    if (!envelope.ok) throw new Error(envelope.error.message);
    return envelope.data;
  });
}

function findBlock<T extends { type: string }>(
  doc: CanvasDocument,
  type: string,
): T | undefined {
  return doc.blocks.find((block) => block.type === type) as T | undefined;
}

describe("Scenario G – Delete with HITL confirmation", () => {
  it("creates PendingAction and renders delete_confirmation on run", async () => {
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

    const response = await run({ request: "Delete invoice INV-2026-1052." });
    const doc = await extractDocument(response);
    expect(doc.status).toBe("AWAITING_CONFIRMATION");

    const confirmBlock = findBlock<{
      type: "delete_confirmation";
      pendingActionId: string;
      summaryFields: Array<{ label: string; value: string }>;
      entityLabel: string;
    }>(doc, "delete_confirmation");

    expect(confirmBlock).toBeDefined();
    expect(confirmBlock!.entityLabel).toBe("INV-2026-1052");
    expect(confirmBlock!.pendingActionId).toBeTruthy();

    const summaryValues = confirmBlock!.summaryFields.map((f) => f.value);
    expect(summaryValues).toContain("INV-2026-1052");
    expect(summaryValues).toContain("Summit Freight");
    expect(summaryValues).toContain("$1,850.00");
    expect(summaryValues).toContain("Pending");
    expect(summaryValues).toContain("Aug 4, 2026");

    const pending = await testData.pendingActions.getById(
      confirmBlock!.pendingActionId,
    );
    expect(pending).not.toBeNull();

    const actionLogCount = await testData.actionLogs.countAll();
    expect(actionLogCount).toBe(0);
  });

  it("confirm executes delete and returns receipt", async () => {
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

    const runResponse = await run({ request: "Delete invoice INV-2026-1052." });
    const runDoc = await extractDocument(runResponse);
    const confirmBlock = findBlock<{
      type: "delete_confirmation";
      pendingActionId: string;
    }>(runDoc, "delete_confirmation");
    expect(confirmBlock).toBeDefined();

    const invoiceBeforeDelete = await testData.invoices.findByNumber(
      "INV-2026-1052",
    );
    expect(invoiceBeforeDelete).not.toBeNull();

    const confirmResponse = await confirm(confirmBlock!.pendingActionId);
    const receiptDoc = await extractDocument(confirmResponse);
    expect(receiptDoc.status).toBe("SUCCESS");

    const receiptBlock = findBlock<{ type: "delete_receipt" }>(
      receiptDoc,
      "delete_receipt",
    );
    expect(receiptBlock).toBeDefined();

    const invoiceAfterDelete = await testData.invoices.findByNumber(
      "INV-2026-1052",
    );
    expect(invoiceAfterDelete).toBeNull();

    const allActionLogs = await testData.actionLogs.list();
    const deleteLogs = allActionLogs.filter(
      (log) => log.actionType === "DELETE_INVOICE",
    );
    expect(deleteLogs).toHaveLength(1);
    expect(deleteLogs[0]!.status).toBe("EXECUTED");
    expect(deleteLogs[0]!.undoAvailable).toBe(true);
    expect(deleteLogs[0]!.beforeState).toBeTruthy();

    const pending = await testData.pendingActions.getById(
      confirmBlock!.pendingActionId,
    );
    expect(pending).not.toBeNull();
    expect(pending!.status).toBe("EXECUTED");
  });

  it("cancel marks pending as CANCELLED without mutation or ActionLog", async () => {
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

    const runResponse = await run({ request: "Delete invoice INV-2026-1052." });
    const runDoc = await extractDocument(runResponse);
    const confirmBlock = findBlock<{
      type: "delete_confirmation";
      pendingActionId: string;
    }>(runDoc, "delete_confirmation");
    expect(confirmBlock).toBeDefined();

    const invoiceBeforeCancel = await testData.invoices.findByNumber(
      "INV-2026-1052",
    );
    expect(invoiceBeforeCancel).not.toBeNull();

    await cancel(confirmBlock!.pendingActionId);

    const invoiceAfterCancel = await testData.invoices.findByNumber(
      "INV-2026-1052",
    );
    expect(invoiceAfterCancel).not.toBeNull();
    expect(invoiceAfterCancel!.id).toBe(invoiceBeforeCancel!.id);

    const actionLogCount = await testData.actionLogs.countAll();
    expect(actionLogCount).toBe(0);

    const pending = await testData.pendingActions.getById(
      confirmBlock!.pendingActionId,
    );
    expect(pending).not.toBeNull();
    expect(pending!.status).toBe("CANCELLED");
  });

  it("rejects replay / already-used pending action", async () => {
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

    const runResponse = await run({ request: "Delete invoice INV-2026-1052." });
    const runDoc = await extractDocument(runResponse);
    const confirmBlock = findBlock<{
      type: "delete_confirmation";
      pendingActionId: string;
    }>(runDoc, "delete_confirmation");

    await confirm(confirmBlock!.pendingActionId);

    const replayResponse = await confirm(confirmBlock!.pendingActionId);
    expect(replayResponse.status).toBe(200);
    const replayDoc = await extractDocument(replayResponse);
    expect(replayDoc.status).toBe("ERROR");

    const allInvoices = await testData.invoices.listAll();
    expect(allInvoices).toHaveLength(13);
  });

  it("rejects confirmation with acknowledged: false", async () => {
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

    const runResponse = await run({ request: "Delete invoice INV-2026-1052." });
    const runDoc = await extractDocument(runResponse);
    const confirmBlock = findBlock<{
      type: "delete_confirmation";
      pendingActionId: string;
    }>(runDoc, "delete_confirmation");
    expect(confirmBlock).toBeDefined();

    const pid = confirmBlock!.pendingActionId;
    const response = await confirmOubio(
      test.request(
        `http://localhost/api/oubio/confirm/${encodeURIComponent(pid)}`,
        {
          method: "POST",
          body: JSON.stringify({ pendingActionId: pid, acknowledged: false }),
        },
      ),
      { params: Promise.resolve({ pendingActionId: pid }) },
    );
    expect(response.status).toBe(200);
    const doc = await extractDocument(response);
    expect(doc.status).toBe("ERROR");

    const invoice = await testData.invoices.findByNumber("INV-2026-1052");
    expect(invoice).not.toBeNull();
  });

  it("rejects confirmation with missing acknowledged field", async () => {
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

    const runResponse = await run({ request: "Delete invoice INV-2026-1052." });
    const runDoc = await extractDocument(runResponse);
    const confirmBlock = findBlock<{
      type: "delete_confirmation";
      pendingActionId: string;
    }>(runDoc, "delete_confirmation");
    expect(confirmBlock).toBeDefined();

    const pid = confirmBlock!.pendingActionId;
    const response = await confirmOubio(
      test.request(
        `http://localhost/api/oubio/confirm/${encodeURIComponent(pid)}`,
        {
          method: "POST",
          body: JSON.stringify({ pendingActionId: pid }),
        },
      ),
      { params: Promise.resolve({ pendingActionId: pid }) },
    );
    expect(response.status).toBe(200);
    const doc = await extractDocument(response);
    expect(doc.status).toBe("ERROR");
  });

  it("rejects confirmation with mismatched body/path pendingActionId", async () => {
    const response = await confirmOubio(
      test.request("http://localhost/api/oubio/confirm/path-id", {
        method: "POST",
        body: JSON.stringify({
          pendingActionId: "different-id",
          acknowledged: true,
        }),
      }),
      { params: Promise.resolve({ pendingActionId: "path-id" }) },
    );
    expect(response.status).toBe(200);
    const doc = await extractDocument(response);
    expect(doc.status).toBe("ERROR");
  });

  it("returns error for non-existent pending action", async () => {
    const response = await confirmOubio(
      test.request("http://localhost/api/oubio/confirm/nonexistent-id", {
        method: "POST",
        body: JSON.stringify({
          pendingActionId: "nonexistent-id",
          acknowledged: true,
        }),
      }),
      { params: Promise.resolve({ pendingActionId: "nonexistent-id" }) },
    );
    expect(response.status).toBe(200);
    const doc = await extractDocument(response);
    expect(doc.status).toBe("ERROR");
  });

  it("renders error for non-existent invoice delete", async () => {
    const { executeWriteTool } = await import("@/lib/agent/writes");
    vi.mocked(runAgent).mockImplementationOnce(
      async (_request: string, ds: unknown) => {
        return executeWriteTool(
          "propose_delete_invoice",
          { invoiceNumber: "INV-2026-9999" },
          ds as Parameters<typeof executeWriteTool>[2],
        );
      },
    );

    const response = await run({ request: "Delete invoice INV-2026-9999." });
    const doc = await extractDocument(response);
    expect(doc.status).toBe("ERROR");
  });
});
