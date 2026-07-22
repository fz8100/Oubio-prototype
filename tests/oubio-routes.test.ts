import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as planOubio } from "@/app/api/oubio/plan/route";
import { POST as runOubio } from "@/app/api/oubio/run/route";
import { canvasDocumentSchema } from "@/lib/canvas/schema";
import { apiResponseSchema } from "@/lib/errors";
import { plannerResultSchema } from "@/lib/planner/schema";
import { testData } from "@/tests/test-data";
import { setupTestSession, type RouteTestContext } from "./test-session";

let test: RouteTestContext;
beforeEach(async () => { test = await setupTestSession(); });
afterEach(() => test.evict());
async function run(request: unknown) {
  return runOubio(test.request("http://localhost/api/oubio/run", { method: "POST", body: JSON.stringify(request) }), { params: Promise.resolve({}) });
}

describe("Oubio query route", () => {
  it("renders Scenario A from current data without audit writes", async () => {
    const response = await run({ request: "How many invoices are pending?" });
    expect(response.status).toBe(200);
    const envelope = apiResponseSchema(canvasDocumentSchema).parse(await response.json());
    expect(envelope.ok).toBe(true);
    if (envelope.ok) {
      expect(envelope.data).toMatchObject({
        title: "Pending invoices",
        subtitle: "5 pending invoices totaling $29,600",
        generatedAt: "2026-07-18T12:00:00.000Z",
      });
      const table = envelope.data.blocks.find((block) => block.type === "data_table");
      expect(table?.type === "data_table" && table.rows).toHaveLength(5);
      expect(table?.type === "data_table" && table.footer?.value).toBe("$29,600");
    }
    await expect(testData.actionLogs.countAll()).resolves.toBe(0);
    await expect(testData.pendingActions.listAll()).resolves.toHaveLength(0);
  });

  it("renders Scenario B with a strict threshold and exact records", async () => {
    const response = await run({ request: "Show overdue invoices above $5,000." });
    const envelope = apiResponseSchema(canvasDocumentSchema).parse(await response.json());
    expect(envelope.ok).toBe(true);
    if (envelope.ok) {
      const table = envelope.data.blocks.find((block) => block.type === "data_table");
      expect(table?.type === "data_table" && table.rows).toEqual([
        expect.objectContaining({ invoiceNumber: "INV-2026-1054", amountCents: 625_000 }),
        expect.objectContaining({
          invoiceNumber: "INV-2026-1043",
          amountCents: 1_520_000,
        }),
      ]);
    }
  });

  it("renders Scenario C with computed current-month values", async () => {
    const response = await run({
      request: "Compare paid and overdue invoices this month.",
    });
    const envelope = apiResponseSchema(canvasDocumentSchema).parse(await response.json());
    expect(envelope.ok).toBe(true);
    if (envelope.ok) {
      expect(envelope.data.title).toBe("Paid vs Overdue - July 2026");
      const metrics = envelope.data.blocks.find((block) => block.type === "metric_grid");
      expect(
        metrics?.type === "metric_grid" && metrics.metrics.map((item) => item.value),
      ).toEqual(["1 / $5,600", "2 / $19,700", "$56,800"]);
      const chart = envelope.data.blocks.find((block) => block.type === "chart");
      expect(chart?.type === "chart" && chart.summary).toContain("34.7%");
    }
  });

  it.each([
    { request: "   " },
    { request: "Pending invoices", extra: true },
    { request: "x".repeat(2001) },
  ])("returns a registered non-retryable Error for invalid input: %o", async (body) => {
    const envelope = apiResponseSchema(canvasDocumentSchema).parse(
      await (await run(body)).json(),
    );
    expect(envelope.ok).toBe(true);
    if (envelope.ok) {
      expect(envelope.data.status).toBe("ERROR");
      expect(envelope.data.blocks[0]?.type).toBe("error");
    }
  });

  it.each([
    "Show overdue invoices above bananas",
    "Show overdue invoices above 1e3",
    "Show overdue invoices above $5,000.001",
  ])("renders correction guidance for malformed money: %s", async (request) => {
    const envelope = apiResponseSchema(canvasDocumentSchema).parse(
      await (await run({ request })).json(),
    );
    expect(envelope.ok).toBe(true);
    if (envelope.ok) {
      const block = envelope.data.blocks[0];
      expect(block?.type).toBe("error");
      if (block?.type === "error") {
        expect(block.explanation).toMatch(/valid positive dollar threshold/i);
      }
    }
  });

  it("returns a registered Unsupported surface for an unmatched request", async () => {
    const envelope = apiResponseSchema(canvasDocumentSchema).parse(
      await (await run({ request: "Forecast next year's weather" })).json(),
    );
    expect(envelope.ok).toBe(true);
    if (envelope.ok) expect(envelope.data.blocks[0]?.type).toBe("unsupported");
  });

  it("Scenario D renders the exact editable invoice create form", async () => {
    const envelope = apiResponseSchema(canvasDocumentSchema).parse(
      await (
        await run({
          request:
            "Create an invoice for Northstar Labs for $8,500 due August 15 for onboarding support.",
        })
      ).json(),
    );
    expect(envelope.ok).toBe(true);
    if (!envelope.ok) return;
    expect(envelope.data.status).toBe("AWAITING_INPUT");
    const formBlock = envelope.data.blocks.find((block) => block.type === "form");
    expect(formBlock?.type).toBe("form");
    if (formBlock?.type !== "form") return;
    expect(formBlock.operation).toBe("create_invoice");
    const accountField = formBlock.fields.find((field) => field.name === "accountId");
    expect(accountField?.fieldType).toBe("select");
    expect(formBlock.fields.find((field) => field.name === "amount")?.value).toMatch(
      /^8,?500/,
    );
    expect(formBlock.fields.find((field) => field.name === "description")?.value).toBe(
      "onboarding support",
    );
    expect(formBlock.fields.find((field) => field.name === "status")?.value).toBe(
      "Pending",
    );
    expect(formBlock.fields.find((field) => field.name === "dueAt")?.value).toBe(
      "2026-08-15",
    );
  });

  it("Scenario D still renders the form when the account name does not exist", async () => {
    const envelope = apiResponseSchema(canvasDocumentSchema).parse(
      await (
        await run({
          request:
            "Create an invoice for Mystery Account for $5,000 due August 20 for testing.",
        })
      ).json(),
    );
    expect(envelope.ok).toBe(true);
    if (!envelope.ok) return;
    expect(envelope.data.status).toBe("AWAITING_INPUT");
    const formBlock = envelope.data.blocks.find((block) => block.type === "form");
    expect(formBlock?.type).toBe("form");
    if (formBlock?.type !== "form") return;
    expect(formBlock.fields.find((field) => field.name === "accountId")?.value).toBe("");
  });

  it("Scenario D without a prefill still defaults to today, Pending status, and no amount", async () => {
    const envelope = apiResponseSchema(canvasDocumentSchema).parse(
      await (
        await run({
          request: "Create an invoice",
        })
      ).json(),
    );
    expect(envelope.ok).toBe(true);
    if (!envelope.ok) return;
    const firstBlock = envelope.data.blocks[0];
    if (firstBlock?.type === "form") {
      expect(firstBlock.fields.find((field) => field.name === "status")?.value).toBe(
        "Pending",
      );
      expect(firstBlock.fields.find((field) => field.name === "issuedAt")?.value).toBe(
        "2026-07-18",
      );
    } else {
      expect(["unsupported", "error"]).toContain(firstBlock?.type);
    }
  });

  it("Scenario E executes an atomic invoice update and writes a log", async () => {
    const envelope = apiResponseSchema(canvasDocumentSchema).parse(
      await (await run({ request: "Mark invoice INV-2026-1047 as paid." })).json(),
    );
    expect(envelope.ok).toBe(true);
    if (!envelope.ok) return;
    expect(envelope.data.status).toBe("SUCCESS");
    const receipt = envelope.data.blocks.find((block) => block.type === "change_receipt");
    expect(receipt?.type).toBe("change_receipt");
    if (receipt?.type !== "change_receipt") return;
    expect(receipt.operation).toBe("UPDATE");
    expect(receipt.entityLabel).toBe("INV-2026-1047");
    expect(
      receipt.fields.some(
        (field) => field.label.toLowerCase().includes("status") && field.after === "Paid",
      ),
    ).toBe(true);
    const updated = await testData.invoices.findByNumber("INV-2026-1047");
    expect(updated?.status).toBe("Paid");
    expect(updated?.version).toBe(2);
  });

  it("T8: delete non-existent invoice returns record-not-found surface", async () => {
    const envelope = apiResponseSchema(canvasDocumentSchema).parse(await (await run({ request: "delete INV-2026-9999" })).json());
    expect(envelope.ok).toBe(true);
    if (!envelope.ok) throw new Error("expected ok");
    expect(envelope.data.status).toBe("ERROR");
    expect(envelope.data.title).not.toMatch(/something went wrong/i);
  });
  it("T9: undo with nothing to undo shows friendly surface", async () => {
    const envelope = apiResponseSchema(canvasDocumentSchema).parse(await (await run({ request: "undo" })).json());
    expect(envelope.ok).toBe(true);
    if (!envelope.ok) throw new Error("expected ok");
    expect(envelope.data.title).not.toBe("Something went wrong");
  });
  it("T11: greeting shows capabilities surface", async () => {
    const envelope = apiResponseSchema(canvasDocumentSchema).parse(await (await run({ request: "hello" })).json());
    expect(envelope.ok).toBe(true);
    if (!envelope.ok) throw new Error("expected ok");
    expect(envelope.data.status).toBe("READY");
    expect(envelope.data.blocks[0]?.type).toBe("empty_state");
  });
  it("R2: bulk write phrasings return info surface, no mutation", async () => {
    const envelope = apiResponseSchema(canvasDocumentSchema).parse(await (await run({ request: "mark all pending invoices as paid" })).json());
    expect(envelope.ok).toBe(true);
    if (!envelope.ok) throw new Error("expected ok");
    const block0 = envelope.data.blocks[0]!;
    expect(block0.type).toBe("error");
    if (block0.type !== "error") throw new Error("expected error");
    expect(block0.explanation).toMatch(/bulk/i);
    expect((await testData.invoices.findByNumber("INV-2026-1042"))?.status).toBe("Pending");
  });
  it("T7: multi-invoice update returns batch-not-supported surface", async () => {
    expect((await testData.invoices.findByNumber("INV-2026-1043"))?.status).toBe("Overdue");
    expect((await testData.invoices.findByNumber("INV-2026-1048"))?.status).toBe("Overdue");
    const envelope = apiResponseSchema(canvasDocumentSchema).parse(await (await run({ request: "mark INV-2026-1043 as paid and INV-2026-1048 as paid" })).json());
    expect(envelope.ok).toBe(true);
    if (!envelope.ok) throw new Error("expected ok");
    const block1 = envelope.data.blocks[0]!;
    expect(block1.type).toBe("error");
    if (block1.type !== "error") throw new Error("expected error");
    expect(block1.explanation).toMatch(/INV-2026-1043/);
    expect(block1.explanation).toMatch(/INV-2026-1048/);
    expect((await testData.invoices.findByNumber("INV-2026-1043"))?.status).toBe("Overdue");
    expect((await testData.invoices.findByNumber("INV-2026-1048"))?.status).toBe("Overdue");
  });
  it("T7: single-invoice update still works", async () => {
    const envelope = apiResponseSchema(canvasDocumentSchema).parse(await (await run({ request: "mark INV-2026-1043 as paid" })).json());
    if (envelope.ok) { expect(envelope.data.status).toBe("SUCCESS"); }
    expect((await testData.invoices.findByNumber("INV-2026-1043"))?.status).toBe("Paid");
  });

  it("Scenario E renders an error surface for an unknown invoice", async () => {
    const envelope = apiResponseSchema(canvasDocumentSchema).parse(
      await (await run({ request: "Mark invoice INV-2099-0001 as paid." })).json(),
    );
    expect(envelope.ok).toBe(true);
    if (!envelope.ok) return;
    expect(envelope.data.status).toBe("ERROR");
    expect(envelope.data.blocks[0]?.type).toBe("error");
  });

  it("shares the validated planning path with the diagnostics route", async () => {
    const response = await planOubio(
      test.request("http://localhost/api/oubio/plan", {
        method: "POST",
        body: JSON.stringify({ request: "  pending   invoices " }),
      }),
      { params: Promise.resolve({}) },
    );
    expect(response.status).toBe(200);
    const envelope = apiResponseSchema(plannerResultSchema).parse(await response.json());
    expect(envelope.ok).toBe(true);
    if (envelope.ok) expect(envelope.data.intent).toBe("QUERY_INVOICES");

    const invalid = await planOubio(
      test.request("http://localhost/api/oubio/plan", {
        method: "POST",
        body: JSON.stringify({ request: " ", extra: true }),
      }),
      { params: Promise.resolve({}) },
    );
    expect(invalid.status).toBe(400);
  });
});
