import { dynamoDataSource } from "@/lib/data-source";
import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { z } from "zod";
import { GET as getHistory } from "@/app/api/oubio/history/route";
import { GET as getHistoryCount } from "@/app/api/oubio/history/count/route";
import { apiResponseSchema } from "@/lib/errors";
import { seedDatabase } from "@/lib/services/seed-service";
import { updateInvoiceWithLog } from "@/lib/services/invoice-update";
import { createInvoiceWithLog } from "@/lib/services/invoice-create";
import { testData } from "@/tests/test-data";

const historyItemSchema = z
  .object({
    id: z.string().min(1),
    actionType: z.enum(["CREATE_INVOICE", "UPDATE_INVOICE", "DELETE_INVOICE"]),
    entityType: z.enum(["Invoice", "Account"]),
    targetId: z.string().min(1),
    entityLabel: z.string().min(1),
    command: z.string().min(1),
    status: z.enum(["EXECUTED", "REVERTED", "REVERT_BLOCKED", "FAILED"]),
    undoAvailable: z.boolean(),
    versionAtExecution: z.number().int().positive().nullable(),
    createdAt: z.string().datetime({ offset: true }),
    isUpdate: z.boolean(),
    isCreate: z.boolean(),
    isDelete: z.boolean(),
    beforeStatus: z.enum(["Draft", "Pending", "Overdue", "Paid"]).nullable(),
    afterStatus: z.enum(["Draft", "Pending", "Overdue", "Paid"]).nullable(),
    beforeAmountCents: z.number().int().nonnegative().safe().nullable(),
    afterAmountCents: z.number().int().nonnegative().safe().nullable(),
    beforeDueAt: z.string().nullable(),
    afterDueAt: z.string().nullable(),
    beforeDescription: z.string().nullable(),
    afterDescription: z.string().nullable(),
    afterInvoiceNumber: z.string().nullable(),
    afterIssuedAt: z.string().nullable(),
  })
  .strict();

const historyListDataSchema = apiResponseSchema(
  z
    .object({
      items: z.array(historyItemSchema),
      count: z.number().int().nonnegative(),
    })
    .strict(),
);

const countDataSchema = apiResponseSchema(
  z.object({ count: z.number().int().nonnegative() }).strict(),
);

beforeEach(async () => {
  await seedDatabase();
});

describe("GET /api/oubio/history", () => {
  it("returns an empty list with count 0 after a clean reset", async () => {
    const response = await getHistory(
      new NextRequest("http://localhost/api/oubio/history"),
    );
    expect(response.status).toBe(200);
    const body = historyListDataSchema.parse(await response.json());
    if (!body.ok) throw new Error("Expected success envelope");
    expect(body.data.items).toEqual([]);
    expect(body.data.count).toBe(0);
  });

  it("returns the newest-first list with typed DTOs after multiple actions", async () => {
    const account = await testData.accounts.findByName("Acme Robotics");
    if (!account) throw new Error("Acme Robotics not found in seed");
    await createInvoiceWithLog(dynamoDataSource, {
      command: "Create",
      accountId: account.id,
      amountCents: 100000,
      status: "Pending",
      issuedAt: "2026-07-18",
      dueAt: "2026-08-15",
      description: "Test create",
    });
    await updateInvoiceWithLog(dynamoDataSource, {
      command: "Mark invoice INV-2026-1047 as paid.",
      invoiceNumber: "INV-2026-1047",
      changes: { status: "Paid" },
    });

    const response = await getHistory(
      new NextRequest("http://localhost/api/oubio/history"),
    );
    const body = historyListDataSchema.parse(await response.json());
    if (!body.ok) throw new Error("Expected success envelope");
    expect(body.data.count).toBe(2);
    expect(body.data.items).toHaveLength(2);
    expect(body.data.items[0]?.actionType).toBe("UPDATE_INVOICE");
    expect(body.data.items[1]?.actionType).toBe("CREATE_INVOICE");
    const updateItem = body.data.items[0];
    if (!updateItem) throw new Error("Missing update item");
    expect(updateItem.entityLabel).toBe("INV-2026-1047");
    expect(updateItem.beforeStatus).toBe("Pending");
    expect(updateItem.afterStatus).toBe("Paid");
    expect(updateItem.afterAmountCents).toBe(1080000);
  });

  it("rejects an unknown filter with a validation error", async () => {
    const response = await getHistory(
      new NextRequest("http://localhost/api/oubio/history?filter=garbage"),
    );
    expect(response.status).toBe(400);
  });

  it("filters by the executed tab", async () => {
    await updateInvoiceWithLog(dynamoDataSource, {
      command: "Mark invoice INV-2026-1047 as paid.",
      invoiceNumber: "INV-2026-1047",
      changes: { status: "Paid" },
    });
    const response = await getHistory(
      new NextRequest("http://localhost/api/oubio/history?filter=executed"),
    );
    const body = historyListDataSchema.parse(await response.json());
    if (!body.ok) throw new Error("Expected success envelope");
    expect(body.data.items).toHaveLength(1);
    expect(body.data.items[0]?.status).toBe("EXECUTED");
  });

  it("does not leak raw snapshots in the API response", async () => {
    await updateInvoiceWithLog(dynamoDataSource, {
      command: "Mark invoice INV-2026-1047 as paid.",
      invoiceNumber: "INV-2026-1047",
      changes: { status: "Paid" },
    });
    const response = await getHistory(
      new NextRequest("http://localhost/api/oubio/history"),
    );
    const body = historyListDataSchema.parse(await response.json());
    const serialized = JSON.stringify(body);
    expect(serialized).not.toContain("schemaVersion");
    expect(serialized).not.toContain("beforeState");
    expect(serialized).not.toContain("afterState");
  });
});

describe("GET /api/oubio/history/count", () => {
  it("returns the running count of actions", async () => {
    const response = await getHistoryCount();
    const body = countDataSchema.parse(await response.json());
    if (!body.ok) throw new Error("Expected success envelope");
    expect(body.data.count).toBe(0);

    await updateInvoiceWithLog(dynamoDataSource, {
      command: "Mark invoice INV-2026-1047 as paid.",
      invoiceNumber: "INV-2026-1047",
      changes: { status: "Paid" },
    });

    const second = await getHistoryCount();
    const secondBody = countDataSchema.parse(await second.json());
    if (!secondBody.ok) throw new Error("Expected success envelope");
    expect(secondBody.data.count).toBe(1);
  });
});
