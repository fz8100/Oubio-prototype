import { PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "@/lib/db";
import { SNAPSHOT_SCHEMA_VERSION } from "@/lib/snapshots/schema";
import { z } from "zod";
import { dateOnlySchema } from "@/lib/date-only";

export type ActionLogStatus = "EXECUTED" | "REVERTED" | "REVERT_BLOCKED" | "FAILED";

export type ActionLogActionType = "CREATE_INVOICE" | "UPDATE_INVOICE" | "DELETE_INVOICE";

export interface InvoiceActionDiff {
  invoiceNumber: string;
  status: "Draft" | "Pending" | "Overdue" | "Paid";
  amountCents: number;
  description: string;
  issuedAt: string;
  dueAt: string;
  version: number;
}

const invoiceActionDiffSchema = z
  .object({
    schemaVersion: z.literal(SNAPSHOT_SCHEMA_VERSION),
    invoiceNumber: z.string().min(1).optional(),
    accountId: z.string().optional(),
    amountCents: z.number().int().nonnegative().safe(),
    status: z.enum(["Draft", "Pending", "Overdue", "Paid"]),
    description: z.string().min(1),
    issuedAt: dateOnlySchema.optional(),
    dueAt: dateOnlySchema,
    version: z.number().int().positive().optional(),
  })
  .passthrough();

export function parseInvoiceActionDiff(value: string | null): InvoiceActionDiff | null {
  if (!value) return null;
  try {
    const parsed = invoiceActionDiffSchema.safeParse(JSON.parse(value));
    if (!parsed.success) return null;
    const data = parsed.data;
    if (!data.invoiceNumber || data.issuedAt === undefined) return null;
    return {
      invoiceNumber: data.invoiceNumber,
      status: data.status,
      amountCents: data.amountCents,
      description: data.description,
      issuedAt: data.issuedAt,
      dueAt: data.dueAt,
      version: data.version ?? 1,
    };
  } catch {
    return null;
  }
}

export interface ActionLogListEntry {
  id: string;
  actionType: ActionLogActionType;
  entityType: "Invoice" | "Account";
  targetId: string;
  entityLabel: string;
  command: string;
  status: ActionLogStatus;
  undoAvailable: boolean;
  versionAtExecution: number | null;
  createdAt: string;
  before: InvoiceActionDiff | null;
  after: InvoiceActionDiff | null;
  isUpdate: boolean;
  isCreate: boolean;
  isDelete: boolean;
}

export interface ListActionLogsOptions {
  filter?: "all" | "executed" | "reverted" | "review";
  take?: number;
  prisma?: PrismaClient;
}

export async function listActionLogs(
  options: ListActionLogsOptions = {},
): Promise<ActionLogListEntry[]> {
  const prisma = options.prisma ?? defaultPrisma;
  const filter = options.filter ?? "all";
  const where: PrismaActionLogWhere = {};
  if (filter === "executed") {
    where.status = "EXECUTED";
  } else if (filter === "reverted") {
    where.status = "REVERTED";
  } else if (filter === "review") {
    where.status = "REVERT_BLOCKED";
  }

  const logs = await prisma.actionLog.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: options.take,
  });

  return logs.map(toListEntry);
}

export async function countActionLogs(
  options: { prisma?: PrismaClient } = {},
): Promise<number> {
  const prisma = options.prisma ?? defaultPrisma;
  return prisma.actionLog.count();
}

export async function getActionLogById(
  id: string,
  options: { prisma?: PrismaClient } = {},
): Promise<ActionLogListEntry | null> {
  const prisma = options.prisma ?? defaultPrisma;
  const log = await prisma.actionLog.findUnique({ where: { id } });
  return log ? toListEntry(log) : null;
}

type PrismaActionLogWhere = Record<string, unknown>;

function toListEntry(log: {
  id: string;
  actionType: string;
  entityType: string;
  targetId: string;
  entityLabel: string;
  command: string;
  status: string;
  undoAvailable: boolean;
  versionAtExecution: number | null;
  createdAt: Date;
  beforeState: string | null;
  afterState: string | null;
}): ActionLogListEntry {
  const actionType = (log.actionType as ActionLogActionType) ?? "UPDATE_INVOICE";
  return {
    id: log.id,
    actionType,
    entityType: log.entityType === "Account" ? "Account" : "Invoice",
    targetId: log.targetId,
    entityLabel: log.entityLabel,
    command: log.command,
    status: log.status as ActionLogStatus,
    undoAvailable: log.undoAvailable,
    versionAtExecution: log.versionAtExecution,
    createdAt: log.createdAt.toISOString(),
    before: parseInvoiceActionDiff(log.beforeState),
    after: parseInvoiceActionDiff(log.afterState),
    isUpdate: actionType === "UPDATE_INVOICE",
    isCreate: actionType === "CREATE_INVOICE",
    isDelete: actionType === "DELETE_INVOICE",
  };
}
