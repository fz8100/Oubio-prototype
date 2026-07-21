import { dynamoDataSource } from "@/lib/data-source";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  createInvoiceWithLog,
  InvoiceNumberCollisionError,
} from "@/lib/services/invoice-create";
import { seedDatabase } from "@/lib/services/seed-service";
import { getNextInvoiceNumber } from "@/lib/services/invoice-numbering";
import { testData } from "./test-data";
import { InvoiceRepository } from "@/lib/dynamo/repositories/invoices";
import { utcMidnightFromDateOnly } from "@/lib/dates";
import { newId } from "@/lib/dynamo/ids";
import { SNAPSHOT_SCHEMA_VERSION } from "@/lib/snapshots/schema";

beforeEach(async () => {
  await seedDatabase();
});

afterAll(async () => {
  // The DynamoDB document client uses internal connection pooling; no explicit
  // close hook is required between test runs.
});

async function getNorthstar(): Promise<{ id: string; name: string }> {
  const account = await testData.accounts.findByName("Northstar Labs");
  if (!account) throw new Error("Expected Northstar Labs account in fixture");
  return { id: account.id, name: account.name };
}

describe("createInvoiceWithLog", () => {
  it("creates the first post-seed invoice as INV-2026-1055 with version 1", async () => {
    const account = await getNorthstar();
    const result = await createInvoiceWithLog(dynamoDataSource, {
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
    expect(result.invoice.issuedAt.slice(0, 10)).toBe("2026-07-18");
    expect(result.invoice.dueAt.slice(0, 10)).toBe("2026-08-15");

    const log = await testData.actionLogs.getById(result.actionLogId);
    if (!log) throw new Error("Expected action log to be persisted");
    expect(log.actionType).toBe("CREATE_INVOICE");
    expect(log.entityTypeValue).toBe("Invoice");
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
    const first = await createInvoiceWithLog(dynamoDataSource, {
      command: "First create",
      accountId: account.id,
      amountCents: 100000,
      status: "Pending",
      issuedAt: "2026-07-18",
      dueAt: "2026-08-15",
      description: "First",
    });
    const second = await createInvoiceWithLog(dynamoDataSource, {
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
    await expect(getNextInvoiceNumber(dynamoDataSource)).resolves.toBe("INV-2026-1057");
    await expect(testData.actionLogs.countAll()).resolves.toBe(2);
  });

  it("rolls back the create when the account is missing", async () => {
    const before = (await testData.invoices.listAll()).length;
    await expect(
      createInvoiceWithLog(dynamoDataSource, {
        command: "Missing account",
        accountId: "missing-account",
        amountCents: 100000,
        status: "Pending",
        issuedAt: "2026-07-18",
        dueAt: "2026-08-15",
        description: "Missing account",
      }),
    ).rejects.toThrow(/account does not exist/i);
    await expect(testData.invoices.listAll()).resolves.toHaveLength(before);
    await expect(testData.actionLogs.countAll()).resolves.toBe(0);
  });

  it("preserves atomicity when an exception is thrown during the transaction", async () => {
    const account = await getNorthstar();
    const before = (await testData.invoices.listAll()).length;
    const beforeLogs = await testData.actionLogs.countAll();

    await expect(
      createInvoiceWithLog(dynamoDataSource, {
        command: "Atomic rollback probe",
        accountId: account.id,
        amountCents: 100000,
        status: "Pending",
        issuedAt: "2026-08-15",
        dueAt: "2026-07-18",
        description: "Atomic rollback probe",
      }),
    ).rejects.toThrow(/due date must be on or after/i);

    await expect(testData.invoices.listAll()).resolves.toHaveLength(before);
    await expect(testData.actionLogs.countAll()).resolves.toBe(beforeLogs);
  });

  it("rolls back the create when the due date is before the issue date", async () => {
    const account = await getNorthstar();
    const before = (await testData.invoices.listAll()).length;
    await expect(
      createInvoiceWithLog(dynamoDataSource, {
        command: "Bad date order",
        accountId: account.id,
        amountCents: 100000,
        status: "Pending",
        issuedAt: "2026-08-15",
        dueAt: "2026-07-18",
        description: "Bad date order",
      }),
    ).rejects.toThrow(/due date must be on or after/i);
    await expect(testData.invoices.listAll()).resolves.toHaveLength(before);
    await expect(testData.actionLogs.countAll()).resolves.toBe(0);
  });

  it("allocates the next number after a pre-seeded existing invoice", async () => {
    const account = await getNorthstar();
    await testData.invoices.create(
      InvoiceRepository.toItem({
        id: newId(),
        invoiceNumber: "INV-2026-1055",
        accountId: account.id,
        amountCents: 100,
        status: "Draft",
        issuedAt: utcMidnightFromDateOnly("2026-07-18"),
        dueAt: utcMidnightFromDateOnly("2026-08-15"),
        description: "Pre-seeded invoice",
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    );

    const result = await createInvoiceWithLog(dynamoDataSource, {
      command: "Create after pre-seeded invoice",
      accountId: account.id,
      amountCents: 100000,
      status: "Pending",
      issuedAt: "2026-07-18",
      dueAt: "2026-08-15",
      description: "Create after pre-seeded invoice",
    });

    expect(result.invoice.invoiceNumber).toBe("INV-2026-1056");
    await expect(testData.invoices.listAll()).resolves.toHaveLength(16);
    await expect(testData.actionLogs.countAll()).resolves.toBe(1);
  });

  it("retries once on a unique-number collision and then succeeds", async () => {
    const account = await getNorthstar();
    await testData.invoices.create(
      InvoiceRepository.toItem({
        id: newId(),
        invoiceNumber: "INV-2026-1055",
        accountId: account.id,
        amountCents: 100,
        status: "Draft",
        issuedAt: utcMidnightFromDateOnly("2026-07-18"),
        dueAt: utcMidnightFromDateOnly("2026-08-15"),
        description: "Pre-seeded collision",
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    );
    const sequence: string[] = ["INV-2026-1055", "INV-2026-1056"];
    const result = await createInvoiceWithLog(
      dynamoDataSource,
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
    await expect(testData.invoices.listAll()).resolves.toHaveLength(16);
    await expect(testData.actionLogs.countAll()).resolves.toBe(1);
  });

  it("throws InvoiceNumberCollisionError when both allocations collide", async () => {
    const account = await getNorthstar();
    for (const invoiceNumber of ["INV-2026-1055", "INV-2026-1056"]) {
      await testData.invoices.create(
        InvoiceRepository.toItem({
          id: newId(),
          invoiceNumber,
          accountId: account.id,
          amountCents: 100,
          status: "Draft",
          issuedAt: utcMidnightFromDateOnly("2026-07-18"),
          dueAt: utcMidnightFromDateOnly("2026-08-15"),
          description: `Pre-seeded collision ${invoiceNumber}`,
          version: 1,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
      );
    }
    const sequence: string[] = ["INV-2026-1055", "INV-2026-1056"];
    const before = (await testData.invoices.listAll()).length;
    await expect(
      createInvoiceWithLog(
        dynamoDataSource,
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
    await expect(testData.invoices.listAll()).resolves.toHaveLength(before);
    await expect(testData.actionLogs.countAll()).resolves.toBe(0);
  });
});
