import { z } from "zod";
import type { ActionLogListEntry } from "@/lib/queries/history";

export const historyFilterEnum = z.enum(["all", "executed", "reverted", "review"]);

export const historyItemSchema = z
  .object({
    id: z.string().min(1),
    actionType: z.enum(["CREATE_INVOICE", "UPDATE_INVOICE", "DELETE_INVOICE"]),
    entityType: z.enum(["Invoice", "Account"]),
    targetId: z.string().min(1),
    entityLabel: z.string().min(1),
    command: z.string().min(1),
    status: z.enum(["EXECUTED", "REVERTED", "REVERT_BLOCKED", "FAILED"]),
    undoAvailable: z.boolean(),
    versionAtExecution: z.number().int().positive().nullable(),
    createdAt: z.string().datetime({ offset: true }),
    isUpdate: z.boolean(),
    isCreate: z.boolean(),
    isDelete: z.boolean(),
    beforeStatus: z.enum(["Draft", "Pending", "Overdue", "Paid"]).nullable(),
    afterStatus: z.enum(["Draft", "Pending", "Overdue", "Paid"]).nullable(),
    beforeAmountCents: z.number().int().nonnegative().safe().nullable(),
    afterAmountCents: z.number().int().nonnegative().safe().nullable(),
    beforeDueAt: z.string().nullable(),
    afterDueAt: z.string().nullable(),
    beforeDescription: z.string().nullable(),
    afterDescription: z.string().nullable(),
    afterInvoiceNumber: z.string().nullable(),
    afterIssuedAt: z.string().nullable(),
  })
  .strict();

export type HistoryItemDto = z.infer<typeof historyItemSchema>;

export const historyListDataSchema = z
  .object({
    items: z.array(historyItemSchema),
    count: z.number().int().nonnegative(),
  })
  .strict();

export type HistoryListData = z.infer<typeof historyListDataSchema>;

export function toHistoryItemDto(entry: ActionLogListEntry): HistoryItemDto {
  return {
    id: entry.id,
    actionType: entry.actionType,
    entityType: entry.entityType,
    targetId: entry.targetId,
    entityLabel: entry.entityLabel,
    command: entry.command,
    status: entry.status,
    undoAvailable: entry.undoAvailable,
    versionAtExecution: entry.versionAtExecution,
    createdAt: entry.createdAt,
    isUpdate: entry.isUpdate,
    isCreate: entry.isCreate,
    isDelete: entry.isDelete,
    beforeStatus: entry.before?.status ?? null,
    afterStatus: entry.after?.status ?? null,
    beforeAmountCents: entry.before?.amountCents ?? null,
    afterAmountCents: entry.after?.amountCents ?? null,
    beforeDueAt: entry.before?.dueAt ?? null,
    afterDueAt: entry.after?.dueAt ?? null,
    beforeDescription: entry.before?.description ?? null,
    afterDescription: entry.after?.description ?? null,
    afterInvoiceNumber: entry.after?.invoiceNumber ?? null,
    afterIssuedAt: entry.after?.issuedAt ?? null,
  };
}
