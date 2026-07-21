import {
  TransactWriteCommand,
  type TransactWriteCommandInput,
} from "@aws-sdk/lib-dynamodb";
import { docClient, TABLE_NAME } from "@/lib/dynamo/client";
import {
  ConditionalCheckFailedError,
  isConditionalCheckFailed,
} from "@/lib/dynamo/errors";

type TransactItemBase = NonNullable<TransactWriteCommandInput["TransactItems"]>[number];

type WithoutTableName<T> = Omit<T, "TableName">;

export type TransactPut = { Put: WithoutTableName<NonNullable<TransactItemBase["Put"]>> };
export type TransactDelete = {
  Delete: WithoutTableName<NonNullable<TransactItemBase["Delete"]>>;
};
export type TransactUpdate = {
  Update: WithoutTableName<NonNullable<TransactItemBase["Update"]>>;
};
export type TransactConditionCheck = {
  ConditionCheck: WithoutTableName<NonNullable<TransactItemBase["ConditionCheck"]>>;
};

export type TransactOperation =
  TransactPut | TransactDelete | TransactUpdate | TransactConditionCheck;

export interface RunTransactionOptions {
  tableName?: string;
}

export class TransactionConflictError extends ConditionalCheckFailedError {
  constructor(message = "Transaction conflict") {
    super(message);
    this.name = "TransactionConflictError";
  }
}

function withTableName(
  operation: TransactOperation,
  tableName: string,
): TransactItemBase {
  if ("Put" in operation && operation.Put) {
    return { Put: { ...operation.Put, TableName: tableName } };
  }
  if ("Delete" in operation && operation.Delete) {
    return { Delete: { ...operation.Delete, TableName: tableName } };
  }
  if ("Update" in operation && operation.Update) {
    return { Update: { ...operation.Update, TableName: tableName } };
  }
  if ("ConditionCheck" in operation && operation.ConditionCheck) {
    return { ConditionCheck: { ...operation.ConditionCheck, TableName: tableName } };
  }
  throw new Error("TransactWriteItem must contain Put, Delete, Update or ConditionCheck");
}

export async function runTransaction(
  operations: TransactOperation[],
  options: RunTransactionOptions = {},
): Promise<void> {
  if (operations.length === 0) return;
  if (operations.length > 100) {
    throw new Error(
      `TransactWriteItems supports at most 100 operations; received ${operations.length}`,
    );
  }
  const tableName = options.tableName ?? TABLE_NAME;
  const items: TransactItemBase[] = operations.map((op) => withTableName(op, tableName));
  try {
    await docClient.send(new TransactWriteCommand({ TransactItems: items }));
  } catch (error) {
    if (isConditionalCheckFailed(error)) {
      throw new TransactionConflictError();
    }
    throw error;
  }
}
