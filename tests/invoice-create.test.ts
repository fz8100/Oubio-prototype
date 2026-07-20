import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import {
  createInvoiceWithLog,
  InvoiceNumberCollisionError,
} from "@/lib/services/invoice-create";
import { seedDatabase } from "@/lib/services/seed-service";
import { getNextInvoiceNumber } from "@/lib/services/invoice-numbering";
import { SNAPSHOT_SCHEMA_VERSION } from "@/lib/snapshots/schema";

const prisma = new PrismaClient();

beforeEach(async () => {
  await seedDatabase(prisma);
});

afterAll(async () => {
  await prisma.$disconnect();
});

async function getNorthstar(): Promise<{ id: string; name: string }> {
  const account = await prisma.account.findFirstOrThrow({
    where: { name: "Northstar Labs" },
  });
  return { id: account.id, name: account.name };
}

describe("createInvoiceWithLog", () => {
  it("creates the first post-seed invoice as INV-2026-1055 with version 1", async () => {
    const account = await getNorthstar();
    const result = await createInvoiceWithLog({
      command:
        "Create an invoice for Northstar Labs for $8,500 due August 15 for onboarding support.",
      accountId: account.id,
      amountCents: 850000,
      status: "Pending",
      issuedAt: "2026-07-18",
      dueAt: "2026-08-15",
      description: "Onboarding support",
    });

    expect(result.invoice.invoiceNumber).toBe("INV-2026-1055");
    expect(result.invoice.version).toBe(1);
    expect(result.invoice.status).toBe("Pending");
    expect(result.invoice.amountCents).toBe(850000);
    expect(result.invoice.issuedAt.toISOString().slice(0, 10)).toBe("2026-07-18");
    expect(result.invoice.dueAt.toISOString().slice(0, 10)).toBe("2026-08-15");

    const log = await prisma.actionLog.findUniqueOrThrow({
      where: { id: result.actionLogId },
    });
    expect(log.actionType).toBe("CREATE_INVOICE");
    expect(log.entityType).toBe("Invoice");
    expect(log.targetId).toBe(result.invoice.id);
    expect(log.entityLabel).toBe("INV-2026-1055");
    expect(log.beforeState).toBeNull();
    expect(log.status).toBe("EXECUTED");
    expect(log.undoAvailable).toBe(true);
    expect(log.versionAtExecution).toBe(1);

    const afterState = JSON.parse(log.afterState ?? "{}");
    expect(afterState).toMatchObject({
      schemaVersion: SNAPSHOT_SCHEMA_VERSION,
      invoiceNumber: "INV-2026-1055",
      accountId: account.id,
      amountCents: 850000,
      status: "Pending",
      issuedAt: "2026-07-18",
      dueAt: "2026-08-15",
      description: "Onboarding support",
      version: 1,
    });
  });

  it("allocates successive numbers deterministically and writes an ActionLog per create", async () => {
    const account = await getNorthstar();
    const first = await createInvoiceWithLog({
      command: "First create",
      accountId: account.id,
      amountCents: 100000,
      status: "Pending",
      issuedAt: "2026-07-18",
      dueAt: "2026-08-15",
      description: "First",
    });
    const second = await createInvoiceWithLog({
      command: "Second create",
      accountId: account.id,
      amountCents: 200000,
      status: "Pending",
      issuedAt: "2026-07-18",
      dueAt: "2026-08-15",
      description: "Second",
    });

    expect(first.invoice.invoiceNumber).toBe("INV-2026-1055");
    expect(second.invoice.invoiceNumber).toBe("INV-2026-1056");
    await expect(getNextInvoiceNumber(prisma)).resolves.toBe("INV-2026-1057");
    await expect(prisma.actionLog.count()).resolves.toBe(2);
  });

  it("rolls back the create when the account is missing", async () => {
    const before = await prisma.invoice.count();
    await expect(
      createInvoiceWithLog({
        command: "Missing account",
        accountId: "missing-account",
        amountCents: 100000,
        status: "Pending",
        issuedAt: "2026-07-18",
        dueAt: "2026-08-15",
        description: "Missing account",
      }),
    ).rejects.toThrow(/account does not exist/i);
    await expect(prisma.invoice.count()).resolves.toBe(before);
    await expect(prisma.actionLog.count()).resolves.toBe(0);
  });

  it("preserves atomicity when an exception is thrown during the transaction", async () => {
    const account = await getNorthstar();
    const before = await prisma.invoice.count();
    const beforeLogs = await prisma.actionLog.count();

    // Use a due date before the issue date to force the inner validation to
    // throw after the account lookup, but before any DB writes occur.
    await expect(
      createInvoiceWithLog({
        command: "Atomic rollback probe",
        accountId: account.id,
        amountCents: 100000,
        status: "Pending",
        issuedAt: "2026-08-15",
        dueAt: "2026-07-18",
        description: "Atomic rollback probe",
      }),
    ).rejects.toThrow(/due date must be on or after/i);

    await expect(prisma.invoice.count()).resolves.toBe(before);
    await expect(prisma.actionLog.count()).resolves.toBe(beforeLogs);
  });

  it("rolls back the create when the due date is before the issue date", async () => {
    const account = await getNorthstar();
    const before = await prisma.invoice.count();
    await expect(
      createInvoiceWithLog({
        command: "Bad date order",
        accountId: account.id,
        amountCents: 100000,
        status: "Pending",
        issuedAt: "2026-08-15",
        dueAt: "2026-07-18",
        description: "Bad date order",
      }),
    ).rejects.toThrow(/due date must be on or after/i);
    await expect(prisma.invoice.count()).resolves.toBe(before);
    await expect(prisma.actionLog.count()).resolves.toBe(0);
  });

  it("allocates the next number after a pre-seeded existing invoice", async () => {
    const account = await getNorthstar();
    await prisma.invoice.create({
      data: {
        invoiceNumber: "INV-2026-1055",
        accountId: account.id,
        amountCents: 100,
        status: "Draft",
        issuedAt: new Date("2026-07-18T00:00:00.000Z"),
        dueAt: new Date("2026-08-15T00:00:00.000Z"),
        description: "Pre-seeded invoice",
        version: 1,
      },
    });

    const result = await createInvoiceWithLog({
      command: "Create after pre-seeded invoice",
      accountId: account.id,
      amountCents: 100000,
      status: "Pending",
      issuedAt: "2026-07-18",
      dueAt: "2026-08-15",
      description: "Create after pre-seeded invoice",
    });

    expect(result.invoice.invoiceNumber).toBe("INV-2026-1056");
    await expect(prisma.invoice.count()).resolves.toBe(16);
    await expect(prisma.actionLog.count()).resolves.toBe(1);
  });

  it("retries once on a unique-number collision and then succeeds", async () => {
    const account = await getNorthstar();
    // Seed the would-be first allocation so the unique constraint fires.
    await prisma.invoice.create({
      data: {
        invoiceNumber: "INV-2026-1055",
        accountId: account.id,
        amountCents: 100,
        status: "Draft",
        issuedAt: new Date("2026-07-18T00:00:00.000Z"),
        dueAt: new Date("2026-08-15T00:00:00.000Z"),
        description: "Pre-seeded collision",
        version: 1,
      },
    });
    const sequence: string[] = ["INV-2026-1055", "INV-2026-1056"];
    const result = await createInvoiceWithLog(
      {
        command: "Create with collision retry",
        accountId: account.id,
        amountCents: 100000,
        status: "Pending",
        issuedAt: "2026-07-18",
        dueAt: "2026-08-15",
        description: "Create with collision retry",
      },
      {
        allocateNumber: async () => {
          const next = sequence.shift();
          if (!next) throw new Error("allocator exhausted");
          return next;
        },
      },
    );

    expect(result.invoice.invoiceNumber).toBe("INV-2026-1056");
    expect(sequence).toHaveLength(0);
    await expect(prisma.invoice.count()).resolves.toBe(16);
    await expect(prisma.actionLog.count()).resolves.toBe(1);
  });

  it("throws InvoiceNumberCollisionError when both allocations collide", async () => {
    const account = await getNorthstar();
    // Seed both 1055 and 1056 so the unique constraint fires for the first
    // allocation AND its retry.
    await prisma.invoice.createMany({
      data: [
        {
          invoiceNumber: "INV-2026-1055",
          accountId: account.id,
          amountCents: 100,
          status: "Draft",
          issuedAt: new Date("2026-07-18T00:00:00.000Z"),
          dueAt: new Date("2026-08-15T00:00:00.000Z"),
          description: "Pre-seeded collision A",
          version: 1,
        },
        {
          invoiceNumber: "INV-2026-1056",
          accountId: account.id,
          amountCents: 100,
          status: "Draft",
          issuedAt: new Date("2026-07-18T00:00:00.000Z"),
          dueAt: new Date("2026-08-15T00:00:00.000Z"),
          description: "Pre-seeded collision B",
          version: 1,
        },
      ],
    });
    const sequence: string[] = ["INV-2026-1055", "INV-2026-1056"];
    const before = await prisma.invoice.count();
    await expect(
      createInvoiceWithLog(
        {
          command: "Always collision",
          accountId: account.id,
          amountCents: 100000,
          status: "Pending",
          issuedAt: "2026-07-18",
          dueAt: "2026-08-15",
          description: "Always collision",
        },
        {
          allocateNumber: async () => {
            const next = sequence.shift();
            if (!next) throw new Error("allocator exhausted");
            return next;
          },
        },
      ),
    ).rejects.toBeInstanceOf(InvoiceNumberCollisionError);

    expect(sequence).toHaveLength(0);
    await expect(prisma.invoice.count()).resolves.toBe(before);
    await expect(prisma.actionLog.count()).resolves.toBe(0);
  });
});
