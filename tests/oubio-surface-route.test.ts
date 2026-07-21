import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { GET as getSurface } from "@/app/api/oubio/actions/[actionLogId]/surface/route";
import { apiResponseSchema } from "@/lib/errors";
import { updateInvoiceWithLog } from "@/lib/services/invoice-update";
import { canvasDocumentSchema } from "@/lib/canvas/schema";
import { setupTestSession } from "./test-session";
import type { RouteTestContext } from "./test-session";
import { getActiveDataSource } from "./test-data";

const envelopeSchema = apiResponseSchema(
  z
    .object({
      document: canvasDocumentSchema,
      actionLogId: z.string().min(1),
    })
    .strict(),
);

let test: RouteTestContext;

beforeEach(async () => {
  test = await setupTestSession();
});
afterEach(() => test.evict());
afterAll(async () => {});

async function fetchSurface(id: string): Promise<Response> {
  return getSurface(
    test.request(`http://localhost/api/oubio/actions/${encodeURIComponent(id)}/surface`),
    { params: Promise.resolve({ actionLogId: id }) } as never,
  );
}

describe("GET /api/oubio/actions/[actionLogId]/surface", () => {
  it("rebuilds a change_receipt for an UPDATE log deterministically", async () => {
    const result = await updateInvoiceWithLog(getActiveDataSource(), {
      command: "Mark invoice INV-2026-1047 as paid.",
      invoiceNumber: "INV-2026-1047",
      changes: { status: "Paid" },
    });
    const response = await fetchSurface(result.actionLogId);
    expect(response.status).toBe(200);
    const body = envelopeSchema.parse(await response.json());
    if (!body.ok) throw new Error("Expected success envelope");
    expect(body.data.actionLogId).toBe(result.actionLogId);
    const receipt = body.data.document.blocks.find(
      (block) => block.type === "change_receipt",
    );
    expect(receipt?.type).toBe("change_receipt");
    if (receipt?.type !== "change_receipt") return;
    expect(receipt.operation).toBe("UPDATE");
    expect(receipt.entityLabel).toBe("INV-2026-1047");
    expect(receipt.fields.some((f) => f.label.includes("Status"))).toBe(true);
  });

  it("returns 404 when the action does not exist", async () => {
    const response = await fetchSurface("missing-action-id");
    expect(response.status).toBe(404);
  });

  it("rejects a whitespace-only action id with a validation error", async () => {
    const response = await getSurface(
      test.request("http://localhost/api/oubio/actions/%20%20%20/surface"),
      { params: Promise.resolve({ actionLogId: "   " }) } as never,
    );
    expect(response.status).toBe(400);
  });

  it("does not return raw snapshot JSON in the response", async () => {
    const result = await updateInvoiceWithLog(getActiveDataSource(), {
      command: "Mark invoice INV-2026-1047 as paid.",
      invoiceNumber: "INV-2026-1047",
      changes: { status: "Paid" },
    });
    const response = await fetchSurface(result.actionLogId);
    const body = envelopeSchema.parse(await response.json());
    const serialized = JSON.stringify(body);
    expect(serialized).not.toContain("schemaVersion");
    expect(serialized).not.toContain("beforeState");
  });
});
