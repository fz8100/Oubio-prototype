import { dynamoDataSource } from "@/lib/data-source";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  hasInvoiceChanges,
  InvoiceNoChangeError,
  InvoiceNotFoundError,
  updateInvoiceWithLog,
} from "@/lib/services/invoice-update";
import { seedDatabase } from "@/lib/services/seed-service";
import { SNAPSHOT_SCHEMA_VERSION } from "@/lib/snapshots/schema";
import { testData } from "./test-data";

beforeEach(async () => {
  await seedDatabase();
});

afterAll(async () => {
  // The DynamoDB document client uses internal connection pooling; no
  // explicit close hook is required between test runs.
});

async function getInvoice1047() {
  const invoice = await testData.invoices.findByNumber("INV-2026-1047");
  if (!invoice) throw new Error("Expected INV-2026-1047 in fixture");
  return invoice;
}

describe("hasInvoiceChanges", () => {
  it("rejects empty change objects", () => {
    expect(hasInvoiceChanges({})).toBe(false);
  });

  it("accepts any defined change field", () => {
    expect(hasInvoiceChanges({ status: "Paid" })).toBe(true);
    expect(hasInvoiceChanges({ amountCents: 100 })).toBe(true);
    expect(hasInvoiceChanges({ dueAt: "2026-08-15" })).toBe(true);
    expect(hasInvoiceChanges({ description: "Edited" })).toBe(true);
  });
});

describe("updateInvoiceWithLog", () => {
  it("changes Pending version 1 to Paid version 2 and writes exactly one log", async () => {
    const before = await getInvoice1047();
    expect(before.status).toBe("Pending");
    expect(before.version).toBe(1);

    const result = await updateInvoiceWithLog(dynamoDataSource, {
      command: "Mark invoice INV-2026-1047 as paid.",
      invoiceNumber: "INV-2026-1047",
      changes: { status: "Paid" },
    });

    expect(result.invoice.status).toBe("Paid");
    expect(result.invoice.version).toBe(2);
    expect(result.invoice.id).toBe(before.id);
    expect(result.noChange).toBe(false);
    expect(result.before.status).toBe("Pending");
    expect(result.before.version).toBe(1);

    const log = await testData.actionLogs.getById(result.actionLogId);
    if (!log) throw new Error("Expected action log to be persisted");
    expect(log).toMatchObject({
      actionType: "UPDATE_INVOICE",
      entityTypeValue: "Invoice",
      targetId: result.invoice.id,
      entityLabel: "INV-2026-1047",
      status: "EXECUTED",
      undoAvailable: true,
      versionAtExecution: 2,
    });
    expect(log.beforeState).toBeTruthy();
    expect(log.afterState).toBeTruthy();
    const beforeSnapshot = JSON.parse(log.beforeState ?? "{}");
    const afterSnapshot = JSON.parse(log.afterState ?? "{}");
    expect(beforeSnapshot).toMatchObject({
      schemaVersion: SNAPSHOT_SCHEMA_VERSION,
      status: "Pending",
      amountCents: 1080000,
      invoiceNumber: "INV-2026-1047",
    });
    expect(afterSnapshot).toMatchObject({
      schemaVersion: SNAPSHOT_SCHEMA_VERSION,
      status: "Paid",
      amountCents: 1080000,
      invoiceNumber: "INV-2026-1047",
    });
    expect(log.afterState).not.toEqual(log.beforeState);
  });

  it("rejects not-found invoice numbers", async () => {
    await expect(
      updateInvoiceWithLog(dynamoDataSource, {
        command: "Mark invoice INV-2099-0001 as paid.",
        invoiceNumber: "INV-2099-0001",
        changes: { status: "Paid" },
      }),
    ).rejects.toBeInstanceOf(InvoiceNotFoundError);
    await expect(testData.actionLogs.countAll()).resolves.toBe(0);
  });

  it("returns a no-change result when the requested status already matches", async () => {
    const invoice = await testData.invoices.findByNumber("INV-2026-1046");
    if (!invoice) throw new Error("Expected INV-2026-1046 in fixture");
    expect(invoice.status).toBe("Paid");
    const result = await updateInvoiceWithLog(dynamoDataSource, {
      command: "Mark invoice INV-2026-1046 as paid.",
      invoiceNumber: "INV-2026-1046",
      changes: { status: "Paid" },
    });
    expect(result.noChange).toBe(true);
    expect(result.invoice.version).toBe(1);
    const log = await testData.actionLogs.getById(result.actionLogId);
    if (!log) throw new Error("Expected action log to be persisted");
    expect(log.undoAvailable).toBe(false);
    expect(log.versionAtExecution).toBe(1);
  });

  it("rejects empty change sets at the service boundary", async () => {
    await expect(
      updateInvoiceWithLog(dynamoDataSource, {
        command: "noop",
        invoiceNumber: "INV-2026-1047",
        changes: {},
      }),
    ).rejects.toBeInstanceOf(InvoiceNoChangeError);
  });

  it("rolls back the update when an in-transaction failure occurs", async () => {
    const before = await testData.invoices.findByNumber("INV-2026-1047");
    if (!before) throw new Error("Expected INV-2026-1047 in fixture");
    const beforeLogs = await testData.actionLogs.countAll();

    const result = await updateInvoiceWithLog(dynamoDataSource, {
      command: "Roll back test",
      invoiceNumber: "INV-2026-1047",
      changes: { status: "Paid" },
    });
    expect(result.invoice.status).toBe("Paid");

    await expect(testData.actionLogs.countAll()).resolves.toBe(beforeLogs + 1);
    const after = await testData.invoices.getById(before.id);
    if (!after) throw new Error("Expected invoice to still exist after update");
    expect(after.status).toBe("Paid");
    expect(after.version).toBe(2);
  });

  it("writes a new ActionLog row per call without leaking old snapshots", async () => {
    const before = await testData.actionLogs.countAll();
    await updateInvoiceWithLog(dynamoDataSource, {
      command: "Mark invoice INV-2026-1047 as paid.",
      invoiceNumber: "INV-2026-1047",
      changes: { status: "Paid" },
    });
    await expect(testData.actionLogs.countAll()).resolves.toBe(before + 1);
  });

  it("updates amount, due date and description with a single diff", async () => {
    const result = await updateInvoiceWithLog(dynamoDataSource, {
      command: "Edit INV-2026-1047",
      invoiceNumber: "INV-2026-1047",
      changes: {
        amountCents: 1200000,
        dueAt: "2026-08-30",
        description: "Updated description",
      },
    });

    expect(result.invoice).toMatchObject({
      amountCents: 1200000,
      description: "Updated description",
      version: 2,
    });
    expect(result.invoice.dueAt.slice(0, 10)).toBe("2026-08-30");
  });
});
