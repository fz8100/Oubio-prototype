import { dynamoDataSource } from "@/lib/data-source";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  undoInvoiceUpdate,
  UndoConcurrentChangeError,
  UndoNotEligibleError,
  UndoInvoiceMissingError,
} from "@/lib/services/invoice-undo";
import {
  blockUndoInvoiceUpdate,
  blockUndoInvoiceCreate,
} from "@/lib/services/invoice-undo-blocked";
import { createInvoiceWithLog } from "@/lib/services/invoice-create";
import { updateInvoiceWithLog } from "@/lib/services/invoice-update";
import { seedDatabase } from "@/lib/services/seed-service";
import { testData } from "./test-data";
import { newId } from "@/lib/dynamo/ids";
import { ActionLogRepository } from "@/lib/dynamo/repositories/action-logs";
import { utcMidnightFromDateOnly } from "@/lib/dates";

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
  if (!first) throw new Error("Expected at least one account");
  return first.id;
}

describe("blockUndoInvoiceUpdate", () => {
  it("marks log REVERT_BLOCKED and returns comparison data when version mismatches", async () => {
    const update = await updateInvoiceWithLog(dynamoDataSource, {
      command: "Mark INV-2026-1047 as paid.",
      invoiceNumber: "INV-2026-1047",
      changes: { status: "Paid" },
    });
    expect(update.invoice).toMatchObject({ status: "Paid", version: 2 });

    await testData.invoices.updateById(update.invoice.id, update.invoice.version, {
      amountCents: 1125000,
    });

    await expect(
      undoInvoiceUpdate(dynamoDataSource, { actionLogId: update.actionLogId }),
    ).rejects.toBeInstanceOf(UndoConcurrentChangeError);

    const blocked = await blockUndoInvoiceUpdate(dynamoDataSource, {
      actionLogId: update.actionLogId,
    });

    expect(blocked.entityType).toBe("Invoice");
    expect(blocked.entityLabel).toBe("INV-2026-1047");
    expect(blocked.expectedVersion).toBe(2);
    expect(blocked.currentVersion).toBe(3);

    expect(blocked.comparison.beforeOubio.length).toBeGreaterThan(0);
    expect(blocked.comparison.afterOubio.length).toBeGreaterThan(0);
    expect(blocked.comparison.currentRecord.length).toBeGreaterThan(0);

    const beforeStatus = blocked.comparison.beforeOubio.find((r) => r.label === "Status");
    expect(beforeStatus?.value).toBe("Pending");

    const afterStatus = blocked.comparison.afterOubio.find((r) => r.label === "Status");
    expect(afterStatus?.value).toBe("Paid");

    const currentStatus = blocked.comparison.currentRecord.find(
      (r) => r.label === "Status",
    );
    expect(currentStatus?.value).toBe("Paid");

    expect(blocked.changedAfterAction.length).toBeGreaterThan(0);
    const amountChange = blocked.changedAfterAction.find((c) => c.field === "Amount");
    expect(amountChange).toBeDefined();
    expect(amountChange!.currentValue).toContain("11,250");

    const log = await testData.actionLogs.getById(update.actionLogId);
    if (!log) throw new Error("Expected log to exist");
    expect(log.status).toBe("REVERT_BLOCKED");
    expect(log.undoAvailable).toBe(false);

    const invoice = await testData.invoices.getById(update.invoice.id);
    if (!invoice) throw new Error("Expected invoice to exist");
    expect(invoice.status).toBe("Paid");
    expect(invoice.amountCents).toBe(1125000);
    expect(invoice.version).toBe(3);
  });

  it("does not mutate entity data when blocking", async () => {
    const update = await updateInvoiceWithLog(dynamoDataSource, {
      command: "Mark INV-2026-1047 as paid.",
      invoiceNumber: "INV-2026-1047",
      changes: { status: "Paid" },
    });

    await testData.invoices.updateById(update.invoice.id, update.invoice.version, {
      description: "CRM manual edit",
    });

    const beforeBlock = await testData.invoices.getById(update.invoice.id);
    if (!beforeBlock) throw new Error("Expected invoice before block");

    await blockUndoInvoiceUpdate(dynamoDataSource, {
      actionLogId: update.actionLogId,
    });

    const afterBlock = await testData.invoices.getById(update.invoice.id);
    if (!afterBlock) throw new Error("Expected invoice after block");

    expect(afterBlock.status).toBe(beforeBlock.status);
    expect(afterBlock.amountCents).toBe(beforeBlock.amountCents);
    expect(afterBlock.description).toBe(beforeBlock.description);
    expect(afterBlock.version).toBe(beforeBlock.version);
  });

  it("throws UndoNotEligibleError for non-existent action log", async () => {
    await expect(
      blockUndoInvoiceUpdate(dynamoDataSource, { actionLogId: "nonexistent-id" }),
    ).rejects.toBeInstanceOf(UndoNotEligibleError);
  });

  it("throws UndoInvoiceMissingError when invoice was deleted", async () => {
    const firstAccount = await getFirstAccountId();
    const update = await updateInvoiceWithLog(dynamoDataSource, {
      command: "Mark INV-2026-1047 as paid.",
      invoiceNumber: "INV-2026-1047",
      changes: { status: "Paid" },
    });

    const targetId = update.invoice.id;
    await testData.invoices.deleteById(targetId, update.invoice.version);

    const snapJson = JSON.stringify({
      schemaVersion: 1,
      invoiceNumber: "INV-2026-1047",
      accountId: firstAccount,
      amountCents: 1080000,
      status: "Pending",
      description: "Test",
      issuedAt: "2026-07-01",
      dueAt: "2026-07-22",
    });
    const newLogId = newId();
    const newLog = ActionLogRepository.toItem({
      id: newLogId,
      command: "test",
      actionType: "UPDATE_INVOICE",
      entityTypeValue: "Invoice",
      targetId,
      entityLabel: "INV-2026-1047",
      beforeState: snapJson,
      afterState: snapJson,
      versionAtExecution: 2,
      status: "EXECUTED",
      undoAvailable: true,
      failureReason: null,
      createdAt: new Date(),
      revertedAt: null,
    });
    await testData.actionLogs.create(newLog);

    await expect(
      blockUndoInvoiceUpdate(dynamoDataSource, { actionLogId: newLog.id }),
    ).rejects.toBeInstanceOf(UndoInvoiceMissingError);
  });

  it("throws UndoNotEligibleError when log is already REVERTED", async () => {
    const update = await updateInvoiceWithLog(dynamoDataSource, {
      command: "Mark INV-2026-1047 as paid.",
      invoiceNumber: "INV-2026-1047",
      changes: { status: "Paid" },
    });

    await testData.actionLogs.updateById(update.actionLogId, {
      status: "REVERTED",
    });

    await expect(
      blockUndoInvoiceUpdate(dynamoDataSource, { actionLogId: update.actionLogId }),
    ).rejects.toBeInstanceOf(UndoNotEligibleError);
  });

  it("throws UndoNotEligibleError when log is already REVERT_BLOCKED", async () => {
    const update = await updateInvoiceWithLog(dynamoDataSource, {
      command: "Mark INV-2026-1047 as paid.",
      invoiceNumber: "INV-2026-1047",
      changes: { status: "Paid" },
    });

    await testData.actionLogs.updateById(update.actionLogId, {
      status: "REVERT_BLOCKED",
      undoAvailable: false,
    });

    await expect(
      blockUndoInvoiceUpdate(dynamoDataSource, { actionLogId: update.actionLogId }),
    ).rejects.toBeInstanceOf(UndoNotEligibleError);
  });

  it("handles null afterState in comparison data", async () => {
    const update = await updateInvoiceWithLog(dynamoDataSource, {
      command: "Mark INV-2026-1047 as paid.",
      invoiceNumber: "INV-2026-1047",
      changes: { status: "Paid" },
    });

    await testData.actionLogs.updateById(update.actionLogId, {
      afterState: null,
    });

    await testData.invoices.updateById(update.invoice.id, update.invoice.version, {
      amountCents: 1125000,
    });

    const blocked = await blockUndoInvoiceUpdate(dynamoDataSource, {
      actionLogId: update.actionLogId,
    });

    expect(blocked.comparison.beforeOubio.length).toBeGreaterThan(0);
    expect(blocked.comparison.afterOubio.length).toBeGreaterThan(0);
    expect(blocked.changedAfterAction).toHaveLength(0);
    expect(blocked.entityType).toBe("Invoice");
  });
});

describe("blockUndoInvoiceCreate", () => {
  it("marks create log REVERT_BLOCKED when invoice was edited after creation", async () => {
    const created = await createInvoiceWithLog(dynamoDataSource, {
      command: "Create test invoice",
      accountId: await getFirstAccountId(),
      amountCents: 500000,
      status: "Pending" as const,
      issuedAt: "2026-07-15",
      dueAt: "2026-08-15",
      description: "Test create block",
    });

    await testData.invoices.updateById(created.invoice.id, created.invoice.version, {
      amountCents: 750000,
    });

    const blocked = await blockUndoInvoiceCreate(dynamoDataSource, {
      actionLogId: created.actionLogId,
    });

    expect(blocked.entityType).toBe("Invoice");
    expect(blocked.expectedVersion).toBe(1);
    expect(blocked.currentVersion).toBe(2);

    const invoice = await testData.invoices.getById(created.invoice.id);
    expect(invoice).not.toBeNull();

    const log = await testData.actionLogs.getById(created.actionLogId);
    if (!log) throw new Error("Expected log to exist");
    expect(log.status).toBe("REVERT_BLOCKED");
  });

  it("throws UndoNotEligibleError for non-existent action log", async () => {
    await expect(
      blockUndoInvoiceCreate(dynamoDataSource, { actionLogId: "nonexistent-id" }),
    ).rejects.toBeInstanceOf(UndoNotEligibleError);
  });

  it("throws UndoNotEligibleError for non-create action type", async () => {
    const update = await updateInvoiceWithLog(dynamoDataSource, {
      command: "Mark INV-2026-1047 as paid.",
      invoiceNumber: "INV-2026-1047",
      changes: { status: "Paid" },
    });

    await testData.invoices.updateById(update.invoice.id, update.invoice.version, {
      amountCents: 999900,
    });

    await expect(
      blockUndoInvoiceCreate(dynamoDataSource, { actionLogId: update.actionLogId }),
    ).rejects.toBeInstanceOf(UndoNotEligibleError);
  });
});

void utcMidnightFromDateOnly;
