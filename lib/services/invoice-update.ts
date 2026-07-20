import { Prisma, PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "@/lib/db";
import { utcMidnightFromDateOnly } from "@/lib/dates";
import { SNAPSHOT_SCHEMA_VERSION } from "@/lib/snapshots/schema";

type TxClient = Omit<
  PrismaClient,
  "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends"
>;

function isPrismaClient(client: PrismaClient | TxClient): client is PrismaClient {
  return typeof (client as PrismaClient).$transaction === "function";
}

export type InvoiceStatus = "Draft" | "Pending" | "Overdue" | "Paid";

export interface InvoiceUpdateChanges {
  status?: InvoiceStatus;
  amountCents?: number;
  dueAt?: string;
  description?: string;
}

export interface InvoiceUpdateInput {
  command: string;
  invoiceNumber: string;
  changes: InvoiceUpdateChanges;
}

export interface InvoiceUpdateResult {
  invoice: {
    id: string;
    invoiceNumber: string;
    accountId: string;
    accountName: string;
    amountCents: number;
    status: InvoiceStatus;
    issuedAt: Date;
    dueAt: Date;
    description: string;
    version: number;
  };
  actionLogId: string;
  before: {
    status: InvoiceStatus;
    amountCents: number;
    dueAt: string;
    description: string;
    version: number;
  };
  noChange: boolean;
}

export class InvoiceNotFoundError extends Error {
  constructor(public readonly invoiceNumber: string) {
    super(`Invoice ${invoiceNumber} not found`);
    this.name = "InvoiceNotFoundError";
  }
}

export class InvoiceAmbiguousNumberError extends Error {
  constructor(public readonly invoiceNumber: string) {
    super(`Invoice number ${invoiceNumber} is ambiguous`);
    this.name = "InvoiceAmbiguousNumberError";
  }
}

export class InvoiceUpdateConflictError extends Error {
  constructor() {
    super("The invoice changed before the action completed");
    this.name = "InvoiceUpdateConflictError";
  }
}

export class InvoiceNoChangeError extends Error {
  constructor() {
    super("No changes to apply");
    this.name = "InvoiceNoChangeError";
  }
}

export interface InvoiceUpdateOptions {
  prisma?: PrismaClient | TxClient;
}

const UPDATE_MUTABLE_FIELDS: ReadonlyArray<keyof InvoiceUpdateChanges> = [
  "status",
  "amountCents",
  "dueAt",
  "description",
];

export function hasInvoiceChanges(
  changes: InvoiceUpdateChanges,
): changes is Required<Pick<InvoiceUpdateChanges, "status">> & InvoiceUpdateChanges {
  return UPDATE_MUTABLE_FIELDS.some((field) => changes[field] !== undefined);
}

export async function updateInvoiceWithLog(
  input: InvoiceUpdateInput,
  options: InvoiceUpdateOptions = {},
): Promise<InvoiceUpdateResult> {
  const client = options.prisma ?? defaultPrisma;
  if (!hasInvoiceChanges(input.changes)) {
    throw new InvoiceNoChangeError();
  }

  if (isPrismaClient(client)) {
    return client.$transaction((tx) => performUpdate(tx, input));
  }
  return performUpdate(client, input);
}

async function performUpdate(
  prisma: Prisma.TransactionClient | TxClient,
  input: InvoiceUpdateInput,
): Promise<InvoiceUpdateResult> {
  const current = await prisma.invoice.findUnique({
    where: { invoiceNumber: input.invoiceNumber },
    include: { account: { select: { id: true, name: true } } },
  });
  if (!current) {
    throw new InvoiceNotFoundError(input.invoiceNumber);
  }

  const beforeSnapshot = {
    status: current.status as InvoiceStatus,
    amountCents: current.amountCents,
    dueAt: serializeDateOnly(current.dueAt),
    description: current.description,
    version: current.version,
  };

  const data: Prisma.InvoiceUpdateManyMutationInput = {};
  if (input.changes.status !== undefined) data.status = input.changes.status;
  if (input.changes.amountCents !== undefined) {
    data.amountCents = input.changes.amountCents;
  }
  if (input.changes.dueAt !== undefined) {
    data.dueAt = utcMidnightFromDateOnly(input.changes.dueAt);
  }
  if (input.changes.description !== undefined) {
    data.description = input.changes.description;
  }
  data.version = current.version + 1;

  const noChange =
    input.changes.status !== undefined &&
    input.changes.status === beforeSnapshot.status &&
    input.changes.amountCents === undefined &&
    input.changes.dueAt === undefined &&
    input.changes.description === undefined;

  if (noChange) {
    const beforeState = serializeSnapshot({
      invoiceNumber: current.invoiceNumber,
      accountId: current.accountId,
      amountCents: current.amountCents,
      status: current.status as InvoiceStatus,
      description: current.description,
      issuedAt: serializeDateOnly(current.issuedAt),
      dueAt: serializeDateOnly(current.dueAt),
    });
    const log = await prisma.actionLog.create({
      data: {
        command: input.command,
        actionType: "UPDATE_INVOICE",
        entityType: "Invoice",
        targetId: current.id,
        entityLabel: current.invoiceNumber,
        beforeState,
        afterState: beforeState,
        versionAtExecution: current.version,
        status: "EXECUTED",
        undoAvailable: false,
      },
    });
    return {
      invoice: {
        id: current.id,
        invoiceNumber: current.invoiceNumber,
        accountId: current.accountId,
        accountName: current.account.name,
        amountCents: current.amountCents,
        status: current.status as InvoiceStatus,
        issuedAt: current.issuedAt,
        dueAt: current.dueAt,
        description: current.description,
        version: current.version,
      },
      actionLogId: log.id,
      before: beforeSnapshot,
      noChange: true,
    };
  }

  const result = await prisma.invoice.updateMany({
    where: { id: current.id, version: current.version },
    data,
  });
  if (result.count !== 1) {
    throw new InvoiceUpdateConflictError();
  }

  const updated = await prisma.invoice.findUniqueOrThrow({
    where: { id: current.id },
    include: { account: { select: { id: true, name: true } } },
  });

  const beforeState = serializeSnapshot({
    invoiceNumber: current.invoiceNumber,
    accountId: current.accountId,
    amountCents: current.amountCents,
    status: current.status as InvoiceStatus,
    description: current.description,
    issuedAt: serializeDateOnly(current.issuedAt),
    dueAt: serializeDateOnly(current.dueAt),
  });
  const afterState = serializeSnapshot({
    invoiceNumber: updated.invoiceNumber,
    accountId: updated.accountId,
    amountCents: updated.amountCents,
    status: updated.status as InvoiceStatus,
    description: updated.description,
    issuedAt: serializeDateOnly(updated.issuedAt),
    dueAt: serializeDateOnly(updated.dueAt),
  });

  const log = await prisma.actionLog.create({
    data: {
      command: input.command,
      actionType: "UPDATE_INVOICE",
      entityType: "Invoice",
      targetId: updated.id,
      entityLabel: updated.invoiceNumber,
      beforeState,
      afterState,
      versionAtExecution: updated.version,
      status: "EXECUTED",
      undoAvailable: true,
    },
  });

  return {
    invoice: {
      id: updated.id,
      invoiceNumber: updated.invoiceNumber,
      accountId: updated.accountId,
      accountName: updated.account.name,
      amountCents: updated.amountCents,
      status: updated.status as InvoiceStatus,
      issuedAt: updated.issuedAt,
      dueAt: updated.dueAt,
      description: updated.description,
      version: updated.version,
    },
    actionLogId: log.id,
    before: beforeSnapshot,
    noChange: false,
  };
}

function serializeDateOnly(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function serializeSnapshot(payload: {
  invoiceNumber: string;
  accountId: string;
  amountCents: number;
  status: InvoiceStatus;
  description: string;
  issuedAt: string;
  dueAt: string;
}): string {
  return JSON.stringify({
    schemaVersion: SNAPSHOT_SCHEMA_VERSION,
    invoiceNumber: payload.invoiceNumber,
    accountId: payload.accountId,
    amountCents: payload.amountCents,
    status: payload.status,
    description: payload.description,
    issuedAt: payload.issuedAt,
    dueAt: payload.dueAt,
  });
}
