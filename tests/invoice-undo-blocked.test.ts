import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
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

const prisma = new PrismaClient();

beforeEach(async () => {
  await seedDatabase(prisma);
});

afterAll(async () => {
  await prisma.$disconnect();
});

async function getFirstAccountId(): Promise<string> {
  return (await prisma.account.findFirstOrThrow()).id;
}

// ── blockUndoInvoiceUpdate ──

describe("blockUndoInvoiceUpdate", () => {
  it("marks log REVERT_BLOCKED and returns comparison data when version mismatches", async () => {
    // Step 1: Perform Oubio update
    const update = await updateInvoiceWithLog(
      {
        command: "Mark INV-2026-1047 as paid.",
        invoiceNumber: "INV-2026-1047",
        changes: { status: "Paid" },
      },
      { prisma },
    );
    expect(update.invoice).toMatchObject({ status: "Paid", version: 2 });

    // Step 2: Simulate CRM manual edit (version now 3)
    await prisma.invoice.update({
      where: { id: update.invoice.id },
      data: { amountCents: 1125000, version: 3 },
    });

    // Step 3: undoInvoiceUpdate should throw UndoConcurrentChangeError
    await expect(
      undoInvoiceUpdate({ actionLogId: update.actionLogId, prisma }),
    ).rejects.toBeInstanceOf(UndoConcurrentChangeError);

    // Step 4: blockUndoInvoiceUpdate should succeed
    const blocked = await blockUndoInvoiceUpdate({
      actionLogId: update.actionLogId,
      prisma,
    });

    // Assert BlockedUndoData structure
    expect(blocked.entityType).toBe("Invoice");
    expect(blocked.entityLabel).toBe("INV-2026-1047");
    expect(blocked.expectedVersion).toBe(2);
    expect(blocked.currentVersion).toBe(3);

    // Assert comparison data
    expect(blocked.comparison.beforeOubio.length).toBeGreaterThan(0);
    expect(blocked.comparison.afterOubio.length).toBeGreaterThan(0);
    expect(blocked.comparison.currentRecord.length).toBeGreaterThan(0);

    // Before Oubio: Pending, $10,800
    const beforeStatus = blocked.comparison.beforeOubio.find((r) => r.label === "Status");
    expect(beforeStatus?.value).toBe("Pending");

    // After Oubio: Paid, $10,800
    const afterStatus = blocked.comparison.afterOubio.find((r) => r.label === "Status");
    expect(afterStatus?.value).toBe("Paid");

    // Current CRM: Paid, $11,250
    const currentStatus = blocked.comparison.currentRecord.find(
      (r) => r.label === "Status",
    );
    expect(currentStatus?.value).toBe("Paid");

    // Assert changed fields: Amount changed after action
    expect(blocked.changedAfterAction.length).toBeGreaterThan(0);
    const amountChange = blocked.changedAfterAction.find((c) => c.field === "Amount");
    expect(amountChange).toBeDefined();
    expect(amountChange!.currentValue).toContain("11,250");

    // Assert log status is REVERT_BLOCKED
    const log = await prisma.actionLog.findUniqueOrThrow({
      where: { id: update.actionLogId },
    });
    expect(log.status).toBe("REVERT_BLOCKED");
    expect(log.undoAvailable).toBe(false);

    // Assert invoice was NOT mutated
    const invoice = await prisma.invoice.findUniqueOrThrow({
      where: { id: update.invoice.id },
    });
    expect(invoice.status).toBe("Paid");
    expect(invoice.amountCents).toBe(1125000);
    expect(invoice.version).toBe(3);
  });

  it("does not mutate entity data when blocking", async () => {
    const update = await updateInvoiceWithLog(
      {
        command: "Mark INV-2026-1047 as paid.",
        invoiceNumber: "INV-2026-1047",
        changes: { status: "Paid" },
      },
      { prisma },
    );

    // CRM edit bumps version
    await prisma.invoice.update({
      where: { id: update.invoice.id },
      data: { description: "CRM manual edit", version: 3 },
    });

    const beforeBlock = await prisma.invoice.findUniqueOrThrow({
      where: { id: update.invoice.id },
    });

    await blockUndoInvoiceUpdate({
      actionLogId: update.actionLogId,
      prisma,
    });

    const afterBlock = await prisma.invoice.findUniqueOrThrow({
      where: { id: update.invoice.id },
    });

    // No data changed
    expect(afterBlock.status).toBe(beforeBlock.status);
    expect(afterBlock.amountCents).toBe(beforeBlock.amountCents);
    expect(afterBlock.description).toBe(beforeBlock.description);
    expect(afterBlock.version).toBe(beforeBlock.version);
  });

  it("throws UndoNotEligibleError for non-existent action log", async () => {
    await expect(
      blockUndoInvoiceUpdate({ actionLogId: "nonexistent-id", prisma }),
    ).rejects.toBeInstanceOf(UndoNotEligibleError);
  });

  it("throws UndoInvoiceMissingError when invoice was deleted", async () => {
    const firstAccount = await getFirstAccountId();
    const update = await updateInvoiceWithLog(
      {
        command: "Mark INV-2026-1047 as paid.",
        invoiceNumber: "INV-2026-1047",
        changes: { status: "Paid" },
      },
      { prisma },
    );

    const targetId = update.invoice.id;
    // Remove action log FK, then delete invoice
    await prisma.actionLog.delete({ where: { id: update.actionLogId } });
    await prisma.invoice.delete({ where: { id: targetId } });

    // Re-create action log pointing to now-deleted invoice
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
    const newLog = await prisma.actionLog.create({
      data: {
        command: "test",
        actionType: "UPDATE_INVOICE",
        entityType: "Invoice",
        targetId,
        entityLabel: "INV-2026-1047",
        beforeState: snapJson,
        afterState: snapJson,
        versionAtExecution: 2,
        status: "EXECUTED",
        undoAvailable: true,
      },
    });

    await expect(
      blockUndoInvoiceUpdate({ actionLogId: newLog.id, prisma }),
    ).rejects.toBeInstanceOf(UndoInvoiceMissingError);
  });

  it("throws UndoNotEligibleError when log is already REVERTED", async () => {
    const update = await updateInvoiceWithLog(
      {
        command: "Mark INV-2026-1047 as paid.",
        invoiceNumber: "INV-2026-1047",
        changes: { status: "Paid" },
      },
      { prisma },
    );

    await prisma.actionLog.update({
      where: { id: update.actionLogId },
      data: { status: "REVERTED" },
    });

    await expect(
      blockUndoInvoiceUpdate({ actionLogId: update.actionLogId, prisma }),
    ).rejects.toBeInstanceOf(UndoNotEligibleError);
  });

  it("throws UndoNotEligibleError when log is already REVERT_BLOCKED", async () => {
    const update = await updateInvoiceWithLog(
      {
        command: "Mark INV-2026-1047 as paid.",
        invoiceNumber: "INV-2026-1047",
        changes: { status: "Paid" },
      },
      { prisma },
    );

    await prisma.actionLog.update({
      where: { id: update.actionLogId },
      data: { status: "REVERT_BLOCKED", undoAvailable: false },
    });

    await expect(
      blockUndoInvoiceUpdate({ actionLogId: update.actionLogId, prisma }),
    ).rejects.toBeInstanceOf(UndoNotEligibleError);
  });

  it("handles null afterState in comparison data", async () => {
    const update = await updateInvoiceWithLog(
      {
        command: "Mark INV-2026-1047 as paid.",
        invoiceNumber: "INV-2026-1047",
        changes: { status: "Paid" },
      },
      { prisma },
    );

    await prisma.actionLog.update({
      where: { id: update.actionLogId },
      data: { afterState: null },
    });

    await prisma.invoice.update({
      where: { id: update.invoice.id },
      data: { amountCents: 1125000, version: 3 },
    });

    const blocked = await blockUndoInvoiceUpdate({
      actionLogId: update.actionLogId,
      prisma,
    });

    expect(blocked.comparison.beforeOubio.length).toBeGreaterThan(0);
    expect(blocked.comparison.afterOubio.length).toBeGreaterThan(0);
    expect(blocked.changedAfterAction).toHaveLength(0);
    expect(blocked.entityType).toBe("Invoice");
  });
});

// ── blockUndoInvoiceCreate ──

describe("blockUndoInvoiceCreate", () => {
  it("marks create log REVERT_BLOCKED when invoice was edited after creation", async () => {
    const created = await createInvoiceWithLog(
      {
        command: "Create test invoice",
        accountId: await getFirstAccountId(),
        amountCents: 500000,
        status: "Pending" as const,
        issuedAt: "2026-07-15",
        dueAt: "2026-08-15",
        description: "Test create block",
      },
      { prisma },
    );

    // CRM edits after creation
    await prisma.invoice.update({
      where: { id: created.invoice.id },
      data: { amountCents: 750000, version: 2 },
    });

    const blocked = await blockUndoInvoiceCreate({
      actionLogId: created.actionLogId,
      prisma,
    });

    expect(blocked.entityType).toBe("Invoice");
    expect(blocked.expectedVersion).toBe(1);
    expect(blocked.currentVersion).toBe(2);

    // Assert invoice still exists
    const invoice = await prisma.invoice.findUniqueOrThrow({
      where: { id: created.invoice.id },
    });
    expect(invoice).not.toBeNull();

    // Assert log is blocked
    const log = await prisma.actionLog.findUniqueOrThrow({
      where: { id: created.actionLogId },
    });
    expect(log.status).toBe("REVERT_BLOCKED");
  });

  it("throws UndoNotEligibleError for non-existent action log", async () => {
    await expect(
      blockUndoInvoiceCreate({ actionLogId: "nonexistent-id", prisma }),
    ).rejects.toBeInstanceOf(UndoNotEligibleError);
  });

  it("throws UndoNotEligibleError for non-create action type", async () => {
    const update = await updateInvoiceWithLog(
      {
        command: "Mark INV-2026-1047 as paid.",
        invoiceNumber: "INV-2026-1047",
        changes: { status: "Paid" },
      },
      { prisma },
    );

    await prisma.invoice.update({
      where: { id: update.invoice.id },
      data: { amountCents: 999900, version: 3 },
    });

    await expect(
      blockUndoInvoiceCreate({ actionLogId: update.actionLogId, prisma }),
    ).rejects.toBeInstanceOf(UndoNotEligibleError);
  });
});
