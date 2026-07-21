import type { DynamoDBItem } from "@/lib/dynamo/types";

export type AccountStatus = "Lead" | "Active" | "At Risk" | "Churned";
export type AccountPlan = "Starter" | "Growth" | "Scale";
export type InvoiceStatus = "Draft" | "Pending" | "Overdue" | "Paid";
export type ActionLogStatus = "EXECUTED" | "REVERTED" | "REVERT_BLOCKED" | "FAILED";
export type ActionLogActionType = "CREATE_INVOICE" | "UPDATE_INVOICE" | "DELETE_INVOICE";
export type EntityType = "Account" | "Invoice";
export type PendingActionStatus =
  "PENDING" | "CONFIRMED" | "CANCELLED" | "EXPIRED" | "EXECUTED";

export interface AccountItem extends DynamoDBItem {
  entityType: "ACCOUNT";
  id: string;
  name: string;
  industry: string;
  ownerName: string;
  status: AccountStatus;
  plan: AccountPlan;
  mrrCents: number;
  contactName: string;
  contactEmail: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceItem extends DynamoDBItem {
  entityType: "INVOICE";
  id: string;
  invoiceNumber: string;
  accountId: string;
  amountCents: number;
  status: InvoiceStatus;
  issuedAt: string;
  dueAt: string;
  description: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface ActionLogItem extends DynamoDBItem {
  entityType: "ACTION_LOG";
  id: string;
  command: string;
  actionType: ActionLogActionType;
  entityTypeValue: EntityType;
  targetId: string;
  entityLabel: string;
  beforeState: string | null;
  afterState: string | null;
  versionAtExecution: number | null;
  status: ActionLogStatus;
  undoAvailable: boolean;
  failureReason: string | null;
  createdAt: string;
  revertedAt: string | null;
}

export interface PendingActionItem extends DynamoDBItem {
  entityType: "PENDING_ACTION";
  id: string;
  command: string;
  actionType: string;
  entityTypeValue: EntityType;
  targetId: string;
  entityLabel: string;
  expectedVersion: number;
  resolvedPayload: string;
  payloadHash: string;
  payloadSchemaVersion: number;
  status: PendingActionStatus;
  expiresAt: string;
  createdAt: string;
  executedAt: string | null;
}

export interface MetaItem extends DynamoDBItem {
  entityType: "META";
  value: number;
}

export type AnyItem =
  AccountItem | InvoiceItem | ActionLogItem | PendingActionItem | MetaItem;
