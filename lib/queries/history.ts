import type { DataSource } from "@/lib/data-source";
import { SNAPSHOT_SCHEMA_VERSION } from "@/lib/snapshots/schema";
import { z } from "zod";
import { dateOnlySchema } from "@/lib/date-only";
import type { ActionLogItem } from "@/lib/dynamo/entities";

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
}

export async function listActionLogs(
  ds: DataSource,
  options: ListActionLogsOptions = {},
): Promise<ActionLogListEntry[]> {
  const filter = options.filter ?? "all";
  let logs: ActionLogItem[];
  if (filter === "executed") {
    logs = await ds.actionLogs.list({ status: "EXECUTED", take: options.take });
  } else if (filter === "reverted") {
    logs = await ds.actionLogs.list({ status: "REVERTED", take: options.take });
  } else if (filter === "review") {
    logs = await ds.actionLogs.list({ status: "REVERT_BLOCKED", take: options.take });
  } else {
    logs = await ds.actionLogs.list({ take: options.take });
  }
  return logs.map(toListEntry);
}

export async function countActionLogs(ds: DataSource): Promise<number> {
  return ds.actionLogs.countAll();
}

export async function getActionLogById(
  ds: DataSource,
  id: string,
): Promise<ActionLogListEntry | null> {
  const log = await ds.actionLogs.getById(id);
  return log ? toListEntry(log) : null;
}

function toListEntry(log: ActionLogItem): ActionLogListEntry {
  const actionType = log.actionType ?? "UPDATE_INVOICE";
  return {
    id: log.id,
    actionType,
    entityType: log.entityTypeValue === "Account" ? "Account" : "Invoice",
    targetId: log.targetId,
    entityLabel: log.entityLabel,
    command: log.command,
    status: log.status,
    undoAvailable: log.undoAvailable,
    versionAtExecution: log.versionAtExecution,
    createdAt: log.createdAt,
    before: parseInvoiceActionDiff(log.beforeState),
    after: parseInvoiceActionDiff(log.afterState),
    isUpdate: actionType === "UPDATE_INVOICE",
    isCreate: actionType === "CREATE_INVOICE",
    isDelete: actionType === "DELETE_INVOICE",
  };
}
