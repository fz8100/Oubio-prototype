import { dynamoDataSource } from "@/lib/data-source";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  undoInvoiceUpdate,
  undoLast,
  UndoNotEligibleError,
  UndoConcurrentChangeError,
} from "@/lib/services/invoice-undo";
import { undoInvoiceCreate } from "@/lib/services/invoice-undo-create";
import { createInvoiceWithLog } from "@/lib/services/invoice-create";
import { updateInvoiceWithLog } from "@/lib/services/invoice-update";
import { seedDatabase } from "@/lib/services/seed-service";
import { testData } from "./test-data";

beforeEach(async () => {
  await seedDatabase();
});

afterAll(async () => {
  // The DynamoDB document client uses internal connection pooling; no
  // explicit close hook is required between test runs.
});

async function getFirstAccountId(): Promise<string> {
  const account = await testData.accounts.listAll();
  const first = account[0];
  if (!first) throw new Error("Expected at least one seeded account");
  return first.id;
}

describe("undoLast", () => {
  it("returns null when no eligible actions exist", async () => {
    expect(await undoLast(dynamoDataSource, {})).toBeNull();
  });

  it("selects newest EXECUTED undoAvailable log matching entity/action type", async () => {
    await createInvoiceWithLog(dynamoDataSource, {
      command: "Create invoice",
      accountId: await getFirstAccountId(),
      amountCents: 100000,
      status: "Pending" as const,
      issuedAt: "2026-07-01",
      dueAt: "2026-08-01",
      description: "First",
    });
    const inv = await testData.invoices.findByNumber("INV-2026-1055");
    if (!inv) throw new Error("Expected first created invoice");
    await updateInvoiceWithLog(dynamoDataSource, {
      command: "Update",
      invoiceNumber: inv.invoiceNumber,
      changes: { status: "Paid" },
    });

    const result = await undoLast(dynamoDataSource, {
      entityType: "Invoice",
      actionType: "UPDATE_INVOICE",
    });
    expect(result).not.toBeNull();
    expect(result!.actionType).toBe("UPDATE_INVOICE");
  });

  it("does not select CREATE when filtering for UPDATE only", async () => {
    await createInvoiceWithLog(dynamoDataSource, {
      command: "Create",
      accountId: await getFirstAccountId(),
      amountCents: 50000,
      status: "Draft" as const,
      issuedAt: "2026-07-01",
      dueAt: "2026-08-01",
      description: "Test",
    });
    expect(
      await undoLast(dynamoDataSource, {
        entityType: "Invoice",
        actionType: "UPDATE_INVOICE",
      }),
    ).toBeNull();
  });

  it("excludes REVERTED and non-undoAvailable actions", async () => {
    const create = await createInvoiceWithLog(dynamoDataSource, {
      command: "Create",
      accountId: await getFirstAccountId(),
      amountCents: 30000,
      status: "Draft" as const,
      issuedAt: "2026-07-01",
      dueAt: "2026-08-01",
      description: "Test",
    });
    await undoInvoiceCreate(dynamoDataSource, { actionLogId: create.actionLogId });
    expect(await undoLast(dynamoDataSource, {})).toBeNull();
  });
});

describe("undoInvoiceUpdate", () => {
  it("restores invoice fields and marks log REVERTED with correct version increment", async () => {
    const invoice = await testData.invoices.findByNumber("INV-2026-1047");
    if (!invoice) throw new Error("Expected INV-2026-1047 in fixture");
    expect(invoice.status).toBe("Pending");
    expect(invoice.version).toBe(1);

    const update = await updateInvoiceWithLog(dynamoDataSource, {
      command: "Mark INV-2026-1047 as paid.",
      invoiceNumber: "INV-2026-1047",
      changes: { status: "Paid" },
    });
    expect(update.invoice.status).toBe("Paid");
    expect(update.invoice.version).toBe(2);

    const result = await undoInvoiceUpdate(dynamoDataSource, {
      actionLogId: update.actionLogId,
    });
    expect(result).toMatchObject({ operation: "UPDATE", restoredVersion: 3 });

    const restored = await testData.invoices.getById(update.invoice.id);
    if (!restored) throw new Error("Expected restored invoice to exist");
    expect(restored.status).toBe("Pending");
    expect(restored.version).toBe(3);

    const log = await testData.actionLogs.getById(update.actionLogId);
    if (!log) throw new Error("Expected log to exist");
    expect(log.status).toBe("REVERTED");
    expect(log.revertedAt).not.toBeNull();
  });

  it("blocks undo when invoice was modified after the action", async () => {
    const update = await updateInvoiceWithLog(dynamoDataSource, {
      command: "Mark INV-2026-1047 as paid.",
      invoiceNumber: "INV-2026-1047",
      changes: { status: "Paid" },
    });

    await testData.invoices.updateById(update.invoice.id, update.invoice.version, {
      description: "Manual CRM edit",
    });

    await expect(
      undoInvoiceUpdate(dynamoDataSource, { actionLogId: update.actionLogId }),
    ).rejects.toBeInstanceOf(UndoConcurrentChangeError);

    const log = await testData.actionLogs.getById(update.actionLogId);
    if (!log) throw new Error("Expected log to exist");
    expect(log.status).toBe("EXECUTED");
  });

  it("throws UndoNotEligibleError for non-existent action log", async () => {
    await expect(
      undoInvoiceUpdate(dynamoDataSource, { actionLogId: "nonexistent" }),
    ).rejects.toBeInstanceOf(UndoNotEligibleError);
  });

  it("duplicate undo fails with UndoNotEligibleError", async () => {
    const update = await updateInvoiceWithLog(dynamoDataSource, {
      command: "Mark INV-2026-1047 as paid.",
      invoiceNumber: "INV-2026-1047",
      changes: { status: "Paid" },
    });
    await undoInvoiceUpdate(dynamoDataSource, { actionLogId: update.actionLogId });
    await expect(
      undoInvoiceUpdate(dynamoDataSource, { actionLogId: update.actionLogId }),
    ).rejects.toBeInstanceOf(UndoNotEligibleError);
  });

  it("throws UndoNotEligibleError when undoAvailable is false (no-change update)", async () => {
    const inv = await testData.invoices.findByNumber("INV-2026-1046");
    if (!inv) throw new Error("Expected INV-2026-1046 in fixture");
    expect(inv.status).toBe("Paid");

    const update = await updateInvoiceWithLog(dynamoDataSource, {
      command: "Mark INV-2026-1046 as paid.",
      invoiceNumber: "INV-2026-1046",
      changes: { status: "Paid" },
    });
    expect(update.noChange).toBe(true);

    await expect(
      undoInvoiceUpdate(dynamoDataSource, { actionLogId: update.actionLogId }),
    ).rejects.toBeInstanceOf(UndoNotEligibleError);
  });
});

describe("undoInvoiceCreate", () => {
  it("deletes created invoice and marks log REVERTED in one transaction", async () => {
    const create = await createInvoiceWithLog(dynamoDataSource, {
      command: "Create test invoice",
      accountId: await getFirstAccountId(),
      amountCents: 750000,
      status: "Pending" as const,
      issuedAt: "2026-07-15",
      dueAt: "2026-08-15",
      description: "Test create undo",
    });

    const result = await undoInvoiceCreate(dynamoDataSource, {
      actionLogId: create.actionLogId,
    });
    expect(result.operation).toBe("CREATE");

    expect(await testData.invoices.getById(create.invoice.id)).toBeNull();

    const log = await testData.actionLogs.getById(create.actionLogId);
    if (!log) throw new Error("Expected log to exist");
    expect(log.status).toBe("REVERTED");
  });

  it("blocks undo when invoice was edited after creation", async () => {
    const create = await createInvoiceWithLog(dynamoDataSource, {
      command: "Create",
      accountId: await getFirstAccountId(),
      amountCents: 500000,
      status: "Draft" as const,
      issuedAt: "2026-07-01",
      dueAt: "2026-08-01",
      description: "For edit test",
    });

    await testData.invoices.updateById(create.invoice.id, create.invoice.version, {
      description: "Edited in CRM",
    });

    await expect(
      undoInvoiceCreate(dynamoDataSource, { actionLogId: create.actionLogId }),
    ).rejects.toBeInstanceOf(UndoConcurrentChangeError);

    expect(await testData.invoices.getById(create.invoice.id)).not.toBeNull();
  });

  it("throws UndoNotEligibleError for non-create action type", async () => {
    const update = await updateInvoiceWithLog(dynamoDataSource, {
      command: "Mark INV-2026-1047 as paid.",
      invoiceNumber: "INV-2026-1047",
      changes: { status: "Paid" },
    });
    await expect(
      undoInvoiceCreate(dynamoDataSource, { actionLogId: update.actionLogId }),
    ).rejects.toBeInstanceOf(UndoNotEligibleError);
  });
});

describe("undo transaction boundaries", () => {
  it("rolls back entirely on malformed snapshot", async () => {
    const update = await updateInvoiceWithLog(dynamoDataSource, {
      command: "Mark INV-2026-1047 as paid.",
      invoiceNumber: "INV-2026-1047",
      changes: { status: "Paid" },
    });

    await testData.actionLogs.updateById(update.actionLogId, {
      beforeState: "not-valid-json",
    });

    await expect(
      undoInvoiceUpdate(dynamoDataSource, { actionLogId: update.actionLogId }),
    ).rejects.toThrow();

    const log = await testData.actionLogs.getById(update.actionLogId);
    if (!log) throw new Error("Expected log to exist");
    expect(log.status).toBe("EXECUTED");

    const inv = await testData.invoices.getById(update.invoice.id);
    if (!inv) throw new Error("Expected invoice to still exist");
    expect(inv.status).toBe("Paid");
  });
});
