import { Prisma, PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "@/lib/db";
import { getNextInvoiceNumber } from "@/lib/services/invoice-numbering";
import { utcMidnightFromDateOnly } from "@/lib/dates";
import { SNAPSHOT_SCHEMA_VERSION } from "@/lib/snapshots/schema";

export interface CreateInvoiceInput {
  command: string;
  accountId: string;
  amountCents: number;
  status: "Draft" | "Pending" | "Overdue" | "Paid";
  issuedAt: string;
  dueAt: string;
  description: string;
}

export interface CreateInvoiceResult {
  invoice: {
    id: string;
    invoiceNumber: string;
    accountId: string;
    amountCents: number;
    status: string;
    issuedAt: Date;
    dueAt: Date;
    description: string;
    version: number;
    createdAt: Date;
    updatedAt: Date;
  };
  actionLogId: string;
}

export type InvoiceNumberAllocator = (prisma: PrismaClient) => Promise<string>;

export class InvoiceNumberCollisionError extends Error {
  constructor() {
    super("Could not allocate a unique invoice number after retry");
    this.name = "InvoiceNumberCollisionError";
  }
}

const MAX_NUMBER_RETRIES = 1;

export interface CreateInvoiceOptions {
  prisma?: PrismaClient;
  allocateNumber?: InvoiceNumberAllocator;
}

export async function createInvoiceWithLog(
  input: CreateInvoiceInput,
  options: CreateInvoiceOptions = {},
): Promise<CreateInvoiceResult> {
  const prisma = options.prisma ?? defaultPrisma;
  const allocate = options.allocateNumber ?? getNextInvoiceNumber;
  return createWithNumberRetry(input, prisma, allocate);
}

async function createWithNumberRetry(
  input: CreateInvoiceInput,
  prisma: PrismaClient,
  allocate: InvoiceNumberAllocator,
): Promise<CreateInvoiceResult> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= MAX_NUMBER_RETRIES; attempt += 1) {
    const invoiceNumber = await allocate(prisma);
    try {
      return await runCreateTransaction(input, prisma, invoiceNumber);
    } catch (error) {
      const isCollision =
        error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
      if (!isCollision) {
        throw error;
      }
      lastError = error;
      if (attempt >= MAX_NUMBER_RETRIES) {
        throw new InvoiceNumberCollisionError();
      }
    }
  }
  throw lastError instanceof Error ? lastError : new InvoiceNumberCollisionError();
}

async function runCreateTransaction(
  input: CreateInvoiceInput,
  prisma: PrismaClient,
  invoiceNumber: string,
): Promise<CreateInvoiceResult> {
  return prisma.$transaction(async (tx) => {
    const issuedAt = utcMidnightFromDateOnly(input.issuedAt);
    const dueAt = utcMidnightFromDateOnly(input.dueAt);

    if (dueAt.getTime() < issuedAt.getTime()) {
      throw new Error("Due date must be on or after the issue date");
    }

    const account = await tx.account.findUnique({ where: { id: input.accountId } });
    if (!account) {
      throw new Error("Selected account does not exist");
    }

    const invoice = await tx.invoice.create({
      data: {
        invoiceNumber,
        accountId: input.accountId,
        amountCents: input.amountCents,
        status: input.status,
        issuedAt,
        dueAt,
        description: input.description,
        version: 1,
      },
    });

    const afterState = serializeInvoiceSnapshot(invoice);
    const log = await tx.actionLog.create({
      data: {
        command: input.command,
        actionType: "CREATE_INVOICE",
        entityType: "Invoice",
        targetId: invoice.id,
        entityLabel: invoice.invoiceNumber,
        beforeState: null,
        afterState,
        versionAtExecution: 1,
        status: "EXECUTED",
        undoAvailable: true,
      },
    });

    return {
      invoice: {
        id: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        accountId: invoice.accountId,
        amountCents: invoice.amountCents,
        status: invoice.status,
        issuedAt: invoice.issuedAt,
        dueAt: invoice.dueAt,
        description: invoice.description,
        version: invoice.version,
        createdAt: invoice.createdAt,
        updatedAt: invoice.updatedAt,
      },
      actionLogId: log.id,
    };
  });
}

function serializeInvoiceSnapshot(invoice: {
  invoiceNumber: string;
  accountId: string;
  amountCents: number;
  status: string;
  issuedAt: Date;
  dueAt: Date;
  description: string;
  version: number;
}): string {
  const payload = {
    schemaVersion: SNAPSHOT_SCHEMA_VERSION,
    invoiceNumber: invoice.invoiceNumber,
    accountId: invoice.accountId,
    amountCents: invoice.amountCents,
    status: invoice.status,
    issuedAt: invoice.issuedAt.toISOString().slice(0, 10),
    dueAt: invoice.dueAt.toISOString().slice(0, 10),
    description: invoice.description,
    version: invoice.version,
  };
  return JSON.stringify(payload);
}
