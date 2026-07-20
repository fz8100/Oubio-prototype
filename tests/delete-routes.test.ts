import { PrismaClient } from "@prisma/client";
import { NextRequest } from "next/server";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { POST as planOubio } from "@/app/api/oubio/plan/route";
import { POST as runOubio } from "@/app/api/oubio/run/route";
import { POST as confirmOubio } from "@/app/api/oubio/confirm/[pendingActionId]/route";
import { POST as cancelOubio } from "@/app/api/oubio/cancel/[pendingActionId]/route";
import { canvasDocumentSchema, type CanvasDocument } from "@/lib/canvas/schema";
import { apiResponseSchema } from "@/lib/errors";
import { seedDatabase } from "@/lib/services/seed-service";

const prisma = new PrismaClient();

beforeEach(async () => seedDatabase(prisma));
afterAll(async () => prisma.$disconnect());

async function run(request: unknown) {
  return runOubio(
    new NextRequest("http://localhost/api/oubio/run", {
      method: "POST",
      body: JSON.stringify(request),
    }),
  );
}

async function confirm(pendingActionId: string) {
  return confirmOubio(
    new NextRequest(
      `http://localhost/api/oubio/confirm/${encodeURIComponent(pendingActionId)}`,
      {
        method: "POST",
        body: JSON.stringify({
          pendingActionId,
          acknowledged: true,
        }),
      },
    ),
    { params: Promise.resolve({ pendingActionId }) },
  );
}

async function cancel(pendingActionId: string) {
  return cancelOubio(
    new NextRequest(
      `http://localhost/api/oubio/cancel/${encodeURIComponent(pendingActionId)}`,
      {
        method: "POST",
      },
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
  it("plans DELETE_INVOICE for delete command", async () => {
    const response = await planOubio(
      new NextRequest("http://localhost/api/oubio/plan", {
        method: "POST",
        body: JSON.stringify({ request: "Delete invoice INV-2026-1052." }),
      }),
    );
    const json: unknown = await response.json();
    expect(json).toMatchObject({
      ok: true,
      data: {
        intent: "DELETE_INVOICE",
        operation: "prepare_invoice_delete",
        arguments: { invoiceNumber: "INV-2026-1052" },
        presentationKey: "invoice_delete_confirmation",
      },
    });
  });

  it("creates PendingAction and renders delete_confirmation on run", async () => {
    const response = await run({
      request: "Delete invoice INV-2026-1052.",
    });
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

    // Check summary fields match Scenario G expectations
    const summaryValues = confirmBlock!.summaryFields.map((f) => f.value);
    expect(summaryValues).toContain("INV-2026-1052");
    expect(summaryValues).toContain("Summit Freight");
    expect(summaryValues).toContain("$1,850.00");
    expect(summaryValues).toContain("Pending");
    expect(summaryValues).toContain("Aug 4, 2026");

    // Verify PendingAction was created
    const pendingCount = await prisma.pendingAction.count({
      where: { id: confirmBlock!.pendingActionId },
    });
    expect(pendingCount).toBe(1);

    // No ActionLog should be created yet
    const actionLogCount = await prisma.actionLog.count();
    expect(actionLogCount).toBe(0);
  });

  it("confirm executes delete and returns receipt", async () => {
    // Step 1: Run delete command to create PendingAction
    const runResponse = await run({
      request: "Delete invoice INV-2026-1052.",
    });
    const runDoc = await extractDocument(runResponse);
    const confirmBlock = findBlock<{
      type: "delete_confirmation";
      pendingActionId: string;
    }>(runDoc, "delete_confirmation");
    expect(confirmBlock).toBeDefined();

    const invoiceBeforeDelete = await prisma.invoice.findUnique({
      where: { invoiceNumber: "INV-2026-1052" },
    });
    expect(invoiceBeforeDelete).not.toBeNull();

    // Step 2: Confirm the deletion
    const confirmResponse = await confirm(confirmBlock!.pendingActionId);
    const receiptDoc = await extractDocument(confirmResponse);
    expect(receiptDoc.status).toBe("SUCCESS");

    const receiptBlock = findBlock<{ type: "delete_receipt" }>(
      receiptDoc,
      "delete_receipt",
    );
    expect(receiptBlock).toBeDefined();

    // Invoice should be gone
    const invoiceAfterDelete = await prisma.invoice.findUnique({
      where: { invoiceNumber: "INV-2026-1052" },
    });
    expect(invoiceAfterDelete).toBeNull();

    // ActionLog should be created
    const actionLogs = await prisma.actionLog.findMany({
      where: { actionType: "DELETE_INVOICE" },
    });
    expect(actionLogs).toHaveLength(1);
    expect(actionLogs[0]!.status).toBe("EXECUTED");
    expect(actionLogs[0]!.undoAvailable).toBe(true);
    expect(actionLogs[0]!.beforeState).toBeTruthy();

    // PendingAction should be EXECUTED
    const pending = await prisma.pendingAction.findUnique({
      where: { id: confirmBlock!.pendingActionId },
    });
    expect(pending).not.toBeNull();
    expect(pending!.status).toBe("EXECUTED");
  });

  it("cancel marks pending as CANCELLED without mutation or ActionLog", async () => {
    // Step 1: Run delete command
    const runResponse = await run({
      request: "Delete invoice INV-2026-1052.",
    });
    const runDoc = await extractDocument(runResponse);
    const confirmBlock = findBlock<{
      type: "delete_confirmation";
      pendingActionId: string;
    }>(runDoc, "delete_confirmation");
    expect(confirmBlock).toBeDefined();

    const invoiceBeforeCancel = await prisma.invoice.findUnique({
      where: { invoiceNumber: "INV-2026-1052" },
    });
    expect(invoiceBeforeCancel).not.toBeNull();

    // Step 2: Cancel
    await cancel(confirmBlock!.pendingActionId);

    // Invoice still exists
    const invoiceAfterCancel = await prisma.invoice.findUnique({
      where: { invoiceNumber: "INV-2026-1052" },
    });
    expect(invoiceAfterCancel).not.toBeNull();
    expect(invoiceAfterCancel!.id).toBe(invoiceBeforeCancel!.id);

    // No ActionLog created
    const actionLogCount = await prisma.actionLog.count();
    expect(actionLogCount).toBe(0);

    // PendingAction is CANCELLED
    const pending = await prisma.pendingAction.findUnique({
      where: { id: confirmBlock!.pendingActionId },
    });
    expect(pending).not.toBeNull();
    expect(pending!.status).toBe("CANCELLED");
  });

  it("rejects replay / already-used pending action", async () => {
    // Setup: run + confirm
    const runResponse = await run({
      request: "Delete invoice INV-2026-1052.",
    });
    const runDoc = await extractDocument(runResponse);
    const confirmBlock = findBlock<{
      type: "delete_confirmation";
      pendingActionId: string;
    }>(runDoc, "delete_confirmation");

    await confirm(confirmBlock!.pendingActionId);

    // Replay: try to confirm again — now returns Canvas error surface
    const replayResponse = await confirm(confirmBlock!.pendingActionId);
    expect(replayResponse.status).toBe(200);
    const replayDoc = await extractDocument(replayResponse);
    expect(replayDoc.status).toBe("ERROR");

    // Only one invoice should be deleted
    const invoices = await prisma.invoice.findMany();
    expect(invoices).toHaveLength(13); // seed has 14, one deleted
  });

  it("rejects confirmation with acknowledged: false", async () => {
    const runResponse = await run({
      request: "Delete invoice INV-2026-1052.",
    });
    const runDoc = await extractDocument(runResponse);
    const confirmBlock = findBlock<{
      type: "delete_confirmation";
      pendingActionId: string;
    }>(runDoc, "delete_confirmation");
    expect(confirmBlock).toBeDefined();

    const pid = confirmBlock!.pendingActionId;
    const response = await confirmOubio(
      new NextRequest(`http://localhost/api/oubio/confirm/${encodeURIComponent(pid)}`, {
        method: "POST",
        body: JSON.stringify({
          pendingActionId: pid,
          acknowledged: false,
        }),
      }),
      { params: Promise.resolve({ pendingActionId: pid }) },
    );
    // Now returns Canvas error surface with 200
    expect(response.status).toBe(200);
    const doc = await extractDocument(response);
    expect(doc.status).toBe("ERROR");

    const invoice = await prisma.invoice.findUnique({
      where: { invoiceNumber: "INV-2026-1052" },
    });
    expect(invoice).not.toBeNull();
  });

  it("rejects confirmation with missing acknowledged field", async () => {
    const runResponse = await run({
      request: "Delete invoice INV-2026-1052.",
    });
    const runDoc = await extractDocument(runResponse);
    const confirmBlock = findBlock<{
      type: "delete_confirmation";
      pendingActionId: string;
    }>(runDoc, "delete_confirmation");
    expect(confirmBlock).toBeDefined();

    const pid = confirmBlock!.pendingActionId;
    const response = await confirmOubio(
      new NextRequest(`http://localhost/api/oubio/confirm/${encodeURIComponent(pid)}`, {
        method: "POST",
        body: JSON.stringify({
          pendingActionId: pid,
        }),
      }),
      { params: Promise.resolve({ pendingActionId: pid }) },
    );
    // Now returns Canvas error surface with 200
    expect(response.status).toBe(200);
    const doc = await extractDocument(response);
    expect(doc.status).toBe("ERROR");
  });

  it("rejects confirmation with mismatched body/path pendingActionId", async () => {
    const response = await confirmOubio(
      new NextRequest("http://localhost/api/oubio/confirm/path-id", {
        method: "POST",
        body: JSON.stringify({
          pendingActionId: "different-id",
          acknowledged: true,
        }),
      }),
      { params: Promise.resolve({ pendingActionId: "path-id" }) },
    );
    // Now returns Canvas error surface with 200
    expect(response.status).toBe(200);
    const doc = await extractDocument(response);
    expect(doc.status).toBe("ERROR");
  });

  it("returning error for non-existent pending action", async () => {
    const response = await confirmOubio(
      new NextRequest("http://localhost/api/oubio/confirm/nonexistent-id", {
        method: "POST",
        body: JSON.stringify({
          pendingActionId: "nonexistent-id",
          acknowledged: true,
        }),
      }),
      { params: Promise.resolve({ pendingActionId: "nonexistent-id" }) },
    );
    // Now returns Canvas error surface with 200
    expect(response.status).toBe(200);
    const doc = await extractDocument(response);
    expect(doc.status).toBe("ERROR");
  });

  it("renders error for non-existent invoice", async () => {
    const response = await run({
      request: "Delete invoice INV-2026-9999.",
    });
    const doc = await extractDocument(response);
    expect(doc.status).toBe("ERROR");
  });
});
