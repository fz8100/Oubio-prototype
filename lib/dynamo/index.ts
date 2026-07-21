import { AccountRepository } from "@/lib/dynamo/repositories/accounts";
import { InvoiceRepository } from "@/lib/dynamo/repositories/invoices";
import { ActionLogRepository } from "@/lib/dynamo/repositories/action-logs";
import { PendingActionRepository } from "@/lib/dynamo/repositories/pending-actions";
import { CounterRepository } from "@/lib/dynamo/repositories/counters";
import { BaseCrudRepository } from "@/lib/dynamo/base-crud.repository";
import { TABLE_NAME } from "@/lib/dynamo/client";

export const accounts = new AccountRepository();
export const invoices = new InvoiceRepository();
export const actionLogs = new ActionLogRepository();
export const pendingActions = new PendingActionRepository();
export const counters = new CounterRepository();
export const tableName = TABLE_NAME;
export const dataAccess = new BaseCrudRepository();
