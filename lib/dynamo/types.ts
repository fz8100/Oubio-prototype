export interface DynamoDBItem {
  PK: string;
  SK: string;
  GSI1PK?: string;
  GSI1SK?: string;
  GSI2PK?: string;
  GSI2SK?: string;
  GSI3PK?: string;
  GSI3SK?: string;
  entityType: string;
}

export const ENTITY_TYPE = {
  ACCOUNT: "ACCOUNT",
  INVOICE: "INVOICE",
  ACTION_LOG: "ACTION_LOG",
  PENDING_ACTION: "PENDING_ACTION",
  META: "META",
} as const;

export type EntityType = (typeof ENTITY_TYPE)[keyof typeof ENTITY_TYPE];

export const KEYS = {
  account: (id: string) => ({ PK: `ACCOUNT#${id}`, SK: `ACCOUNT#${id}` }),
  invoice: (id: string) => ({ PK: `INV#${id}`, SK: `INV#${id}` }),
  actionLog: (id: string) => ({ PK: `ACTION#${id}`, SK: `ACTION#${id}` }),
  pendingAction: (id: string) => ({ PK: `PENDING#${id}`, SK: `PENDING#${id}` }),
  meta: () => ({ PK: "META", SK: "INVOICE_COUNTER" }),
} as const;
