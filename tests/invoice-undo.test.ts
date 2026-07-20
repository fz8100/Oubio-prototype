import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import {
  undoInvoiceUpdate,
  undoInvoiceCreate,
  undoLast,
  UndoNotEligibleError,
  UndoConcurrentChangeError,
} from "@/lib/services/invoice-undo";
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

// ── undo_last ──

describe("undoLast", () => {
  it("returns null when no eligible actions exist", async () => {
    expect(await undoLast({ prisma })).toBeNull();
  });

  it("selects newest EXECUTED undoAvailable log matching entity/action type", async () => {
    await createInvoiceWithLog(
      {
        command: "Create invoice",
        accountId: await getFirstAccountId(),
        amountCents: 100000,
        status: "Pending" as const,
        issuedAt: "2026-07-01",
        dueAt: "2026-08-01",
        description: "First",
      },
      { prisma },
    );
    const inv = await prisma.invoice.findFirstOrThrow({
      where: { description: "First" },
    });
    await updateInvoiceWithLog(
      {
        command: "Update",
        invoiceNumber: inv.invoiceNumber,
        changes: { status: "Paid" },
      },
      { prisma },
    );

    const result = await undoLast({
      entityType: "Invoice",
      actionType: "UPDATE_INVOICE",
      prisma,
    });
    expect(result).not.toBeNull();
    expect(result!.actionType).toBe("UPDATE_INVOICE");
  });

  it("does not select CREATE when filtering for UPDATE only", async () => {
    await createInvoiceWithLog(
      {
        command: "Create",
        accountId: await getFirstAccountId(),
        amountCents: 50000,
        status: "Draft" as const,
        issuedAt: "2026-07-01",
        dueAt: "2026-08-01",
        description: "Test",
      },
      { prisma },
    );
    expect(
      await undoLast({ entityType: "Invoice", actionType: "UPDATE_INVOICE", prisma }),
    ).toBeNull();
  });

  it("excludes REVERTED and non-undoAvailable actions", async () => {
    const create = await createInvoiceWithLog(
      {
        command: "Create",
        accountId: await getFirstAccountId(),
        amountCents: 30000,
        status: "Draft" as const,
        issuedAt: "2026-07-01",
        dueAt: "2026-08-01",
        description: "Test",
      },
      { prisma },
    );
    await undoInvoiceCreate({ actionLogId: create.actionLogId, prisma });
    expect(await undoLast({ prisma })).toBeNull();
  });
});

// ── Update undo ──

describe("undoInvoiceUpdate", () => {
  it("restores invoice fields and marks log REVERTED with correct version increment", async () => {
    const invoice = await prisma.invoice.findFirstOrThrow({
      where: { invoiceNumber: "INV-2026-1047" },
    });
    expect(invoice).toMatchObject({ status: "Pending", version: 1 });

    const update = await updateInvoiceWithLog(
      {
        command: "Mark INV-2026-1047 as paid.",
        invoiceNumber: "INV-2026-1047",
        changes: { status: "Paid" },
      },
      { prisma },
    );
    expect(update.invoice).toMatchObject({ status: "Paid", version: 2 });

    const result = await undoInvoiceUpdate({
      actionLogId: update.actionLogId,
      prisma,
    });
    expect(result).toMatchObject({ operation: "UPDATE", restoredVersion: 3 });

    const restored = await prisma.invoice.findUniqueOrThrow({
      where: { id: update.invoice.id },
    });
    expect(restored).toMatchObject({ status: "Pending", version: 3 });

    const log = await prisma.actionLog.findUniqueOrThrow({
      where: { id: update.actionLogId },
    });
    expect(log).toMatchObject({ status: "REVERTED" });
    expect(log.revertedAt).not.toBeNull();
  });

  it("blocks undo when invoice was modified after the action", async () => {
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
      data: { description: "Manual CRM edit", version: 3 },
    });

    await expect(
      undoInvoiceUpdate({ actionLogId: update.actionLogId, prisma }),
    ).rejects.toBeInstanceOf(UndoConcurrentChangeError);

    const log = await prisma.actionLog.findUniqueOrThrow({
      where: { id: update.actionLogId },
    });
    expect(log.status).toBe("EXECUTED");
  });

  it("throws UndoNotEligibleError for non-existent action log", async () => {
    await expect(
      undoInvoiceUpdate({ actionLogId: "nonexistent", prisma }),
    ).rejects.toBeInstanceOf(UndoNotEligibleError);
  });

  it("duplicate undo fails with UndoNotEligibleError", async () => {
    const update = await updateInvoiceWithLog(
      {
        command: "Mark INV-2026-1047 as paid.",
        invoiceNumber: "INV-2026-1047",
        changes: { status: "Paid" },
      },
      { prisma },
    );
    await undoInvoiceUpdate({ actionLogId: update.actionLogId, prisma });
    await expect(
      undoInvoiceUpdate({ actionLogId: update.actionLogId, prisma }),
    ).rejects.toBeInstanceOf(UndoNotEligibleError);
  });

  it("throws UndoNotEligibleError when undoAvailable is false (no-change update)", async () => {
    const inv = await prisma.invoice.findFirstOrThrow({
      where: { invoiceNumber: "INV-2026-1046" },
    });
    expect(inv.status).toBe("Paid");

    const update = await updateInvoiceWithLog(
      {
        command: "Mark INV-2026-1046 as paid.",
        invoiceNumber: "INV-2026-1046",
        changes: { status: "Paid" },
      },
      { prisma },
    );
    expect(update.noChange).toBe(true);

    await expect(
      undoInvoiceUpdate({ actionLogId: update.actionLogId, prisma }),
    ).rejects.toBeInstanceOf(UndoNotEligibleError);
  });
});

// ── Create undo ──

describe("undoInvoiceCreate", () => {
  it("deletes created invoice and marks log REVERTED in one transaction", async () => {
    const create = await createInvoiceWithLog(
      {
        command: "Create test invoice",
        accountId: await getFirstAccountId(),
        amountCents: 750000,
        status: "Pending" as const,
        issuedAt: "2026-07-15",
        dueAt: "2026-08-15",
        description: "Test create undo",
      },
      { prisma },
    );

    const result = await undoInvoiceCreate({
      actionLogId: create.actionLogId,
      prisma,
    });
    expect(result.operation).toBe("CREATE");

    expect(
      await prisma.invoice.findUnique({ where: { id: create.invoice.id } }),
    ).toBeNull();

    const log = await prisma.actionLog.findUniqueOrThrow({
      where: { id: create.actionLogId },
    });
    expect(log.status).toBe("REVERTED");
  });

  it("blocks undo when invoice was edited after creation", async () => {
    const create = await createInvoiceWithLog(
      {
        command: "Create",
        accountId: await getFirstAccountId(),
        amountCents: 500000,
        status: "Draft" as const,
        issuedAt: "2026-07-01",
        dueAt: "2026-08-01",
        description: "For edit test",
      },
      { prisma },
    );

    await prisma.invoice.update({
      where: { id: create.invoice.id },
      data: { description: "Edited in CRM", version: 2 },
    });

    await expect(
      undoInvoiceCreate({ actionLogId: create.actionLogId, prisma }),
    ).rejects.toBeInstanceOf(UndoConcurrentChangeError);

    expect(
      await prisma.invoice.findUnique({ where: { id: create.invoice.id } }),
    ).not.toBeNull();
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
    await expect(
      undoInvoiceCreate({ actionLogId: update.actionLogId, prisma }),
    ).rejects.toBeInstanceOf(UndoNotEligibleError);
  });
});

// ── Transaction atomicity ──

describe("undo transaction boundaries", () => {
  it("rolls back entirely on malformed snapshot", async () => {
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
      data: { beforeState: "not-valid-json" },
    });

    await expect(
      undoInvoiceUpdate({ actionLogId: update.actionLogId, prisma }),
    ).rejects.toThrow();

    const log = await prisma.actionLog.findUniqueOrThrow({
      where: { id: update.actionLogId },
    });
    expect(log.status).toBe("EXECUTED");

    const inv = await prisma.invoice.findUniqueOrThrow({
      where: { id: update.invoice.id },
    });
    expect(inv.status).toBe("Paid");
  });
});
