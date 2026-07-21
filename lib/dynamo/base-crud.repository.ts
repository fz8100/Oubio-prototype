import {
  PutCommand,
  GetCommand,
  UpdateCommand,
  DeleteCommand,
  QueryCommand,
  ScanCommand,
  BatchWriteCommand,
} from "@aws-sdk/lib-dynamodb";
import { docClient, TABLE_NAME } from "@/lib/dynamo/client";
import type { DynamoDBItem } from "@/lib/dynamo/types";

export interface QueryResult<T> {
  items: T[];
  lastEvaluatedKey?: Record<string, unknown>;
}

export interface ScanResult<T> {
  items: T[];
  lastEvaluatedKey?: Record<string, unknown>;
}

export class BaseCrudRepository {
  protected readonly tableName: string;

  constructor(tableName: string = TABLE_NAME) {
    this.tableName = tableName;
  }

  protected async putItem(item: DynamoDBItem): Promise<void> {
    await docClient.send(new PutCommand({ TableName: this.tableName, Item: item }));
  }

  async batchWritePutItems(items: DynamoDBItem[]): Promise<void> {
    for (let i = 0; i < items.length; i += 25) {
      const chunk = items.slice(i, i + 25);
      const requestItems: Array<{ PutRequest: { Item: DynamoDBItem } }> = chunk.map(
        (item) => ({ PutRequest: { Item: item } }),
      );
      let unprocessed: Record<string, unknown> = {
        [this.tableName]: requestItems,
      };
      while (
        unprocessed[this.tableName] &&
        (unprocessed[this.tableName] as unknown[]).length > 0
      ) {
        const result = await docClient.send(
          new BatchWriteCommand({
            RequestItems: unprocessed as never,
          }),
        );
        unprocessed = (result.UnprocessedItems as Record<string, unknown>) ?? {};
        if (Object.keys(unprocessed).length === 0) break;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    }
  }

  protected async putItemIfAbsent(item: DynamoDBItem): Promise<void> {
    await docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: item,
        ConditionExpression: "attribute_not_exists(PK)",
      }),
    );
  }

  protected async getItem<T>(key: { PK: string; SK: string }): Promise<T | null> {
    const result = await docClient.send(
      new GetCommand({ TableName: this.tableName, Key: key, ConsistentRead: true }),
    );
    return (result.Item as T) ?? null;
  }

  protected async batchWriteItems(items: DynamoDBItem[]): Promise<void> {
    await this.batchWritePutItems(items);
  }

  protected async updateItem(
    key: { PK: string; SK: string },
    updates: Record<string, unknown>,
    condition?: {
      expression: string;
      attributeNames?: Record<string, string>;
      attributeValues?: Record<string, unknown>;
    },
  ): Promise<void> {
    const filtered = Object.fromEntries(
      Object.entries(updates).filter(([, value]) => value !== undefined),
    );
    if (Object.keys(filtered).length === 0) return;

    const setExpressions: string[] = [];
    const removeExpressions: string[] = [];
    const attributeNames: Record<string, string> = {
      ...(condition?.attributeNames ?? {}),
    };
    const attributeValues: Record<string, unknown> = {
      ...(condition?.attributeValues ?? {}),
    };

    let nameIndex = 0;
    for (const [field, value] of Object.entries(filtered)) {
      const nameKey = `#f${nameIndex}`;
      const valueKey = `:v${nameIndex}`;
      attributeNames[nameKey] = field;
      if (value === null) {
        removeExpressions.push(nameKey);
      } else {
        attributeValues[valueKey] = value;
        setExpressions.push(`${nameKey} = ${valueKey}`);
      }
      nameIndex += 1;
    }

    const expressionParts: string[] = [];
    if (setExpressions.length > 0)
      expressionParts.push(`SET ${setExpressions.join(", ")}`);
    if (removeExpressions.length > 0)
      expressionParts.push(`REMOVE ${removeExpressions.join(", ")}`);
    if (expressionParts.length === 0) return;

    const params: ConstructorParameters<typeof UpdateCommand>[0] = {
      TableName: this.tableName,
      Key: key,
      UpdateExpression: expressionParts.join(" "),
      ExpressionAttributeNames: attributeNames,
    };
    if (Object.keys(attributeValues).length > 0) {
      params.ExpressionAttributeValues = attributeValues;
    }
    if (condition) {
      params.ConditionExpression = condition.expression;
    }
    await docClient.send(new UpdateCommand(params));
  }

  protected async deleteItem(key: { PK: string; SK: string }): Promise<void> {
    await docClient.send(new DeleteCommand({ TableName: this.tableName, Key: key }));
  }

  async batchDeleteItems(keys: Array<{ PK: string; SK: string }>): Promise<void> {
    for (let i = 0; i < keys.length; i += 25) {
      const chunk = keys.slice(i, i + 25);
      const requestItems: Array<{ DeleteRequest: { Key: { PK: string; SK: string } } }> =
        chunk.map((key) => ({ DeleteRequest: { Key: key } }));
      let unprocessed: Record<string, unknown> = {
        [this.tableName]: requestItems,
      };
      while (
        unprocessed[this.tableName] &&
        (unprocessed[this.tableName] as unknown[]).length > 0
      ) {
        const result = await docClient.send(
          new BatchWriteCommand({
            RequestItems: unprocessed as never,
          }),
        );
        unprocessed = (result.UnprocessedItems as Record<string, unknown>) ?? {};
        if (Object.keys(unprocessed).length === 0) break;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    }
  }

  protected async queryByPk<T>(
    PK: string,
    options?: {
      SK?: string;
      SKBeginsWith?: string;
      SKBetween?: { start: string; end: string };
      filterExpression?: string;
      expressionAttributeNames?: Record<string, string>;
      expressionAttributeValues?: Record<string, unknown>;
      limit?: number;
      scanIndexForward?: boolean;
      exclusiveStartKey?: Record<string, unknown>;
    },
  ): Promise<QueryResult<T>> {
    let keyExpression = "PK = :pk";
    const values: Record<string, unknown> = { ":pk": PK };
    if (options?.SK) {
      keyExpression += " AND SK = :sk";
      values[":sk"] = options.SK;
    } else if (options?.SKBeginsWith) {
      keyExpression += " AND begins_with(SK, :skPrefix)";
      values[":skPrefix"] = options.SKBeginsWith;
    } else if (options?.SKBetween) {
      keyExpression += " AND SK BETWEEN :skStart AND :skEnd";
      values[":skStart"] = options.SKBetween.start;
      values[":skEnd"] = options.SKBetween.end;
    }
    if (options?.expressionAttributeValues) {
      Object.assign(values, options.expressionAttributeValues);
    }
    const result = await docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: keyExpression,
        FilterExpression: options?.filterExpression,
        ExpressionAttributeNames: options?.expressionAttributeNames,
        ExpressionAttributeValues: values,
        Limit: options?.limit,
        ScanIndexForward: options?.scanIndexForward,
        ExclusiveStartKey: options?.exclusiveStartKey,
      }),
    );
    return {
      items: (result.Items as T[]) ?? [],
      lastEvaluatedKey: result.LastEvaluatedKey,
    };
  }

  protected async scanAll<T>(options?: {
    filterExpression?: string;
    expressionAttributeNames?: Record<string, string>;
    expressionAttributeValues?: Record<string, unknown>;
    exclusiveStartKey?: Record<string, unknown>;
  }): Promise<ScanResult<T>> {
    const items: T[] = [];
    let exclusiveStartKey: Record<string, unknown> | undefined =
      options?.exclusiveStartKey;
    do {
      const result = await docClient.send(
        new ScanCommand({
          TableName: this.tableName,
          FilterExpression: options?.filterExpression,
          ExpressionAttributeNames: options?.expressionAttributeNames,
          ExpressionAttributeValues: options?.expressionAttributeValues,
          ExclusiveStartKey: exclusiveStartKey,
        }),
      );
      items.push(...((result.Items as T[]) ?? []));
      exclusiveStartKey = result.LastEvaluatedKey;
    } while (exclusiveStartKey);
    return { items };
  }

  async scanAllKeysPublic(): Promise<Array<{ PK: string; SK: string }>> {
    const items: Array<{ PK: string; SK: string }> = [];
    let exclusiveStartKey: Record<string, unknown> | undefined;
    do {
      const result = await docClient.send(
        new ScanCommand({
          TableName: this.tableName,
          ProjectionExpression: "PK, SK",
          ExclusiveStartKey: exclusiveStartKey,
        }),
      );
      items.push(...((result.Items as Array<{ PK: string; SK: string }>) ?? []));
      exclusiveStartKey = result.LastEvaluatedKey;
    } while (exclusiveStartKey);
    return items;
  }

  protected async queryCount(
    PK: string,
    options?: {
      SKBeginsWith?: string;
      filterExpression?: string;
      expressionAttributeNames?: Record<string, string>;
      expressionAttributeValues?: Record<string, unknown>;
    },
  ): Promise<number> {
    let keyExpression = "PK = :pk";
    const values: Record<string, unknown> = { ":pk": PK };
    if (options?.SKBeginsWith) {
      keyExpression += " AND begins_with(SK, :skPrefix)";
      values[":skPrefix"] = options.SKBeginsWith;
    }
    if (options?.expressionAttributeValues) {
      Object.assign(values, options.expressionAttributeValues);
    }
    const result = await docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: keyExpression,
        FilterExpression: options?.filterExpression,
        ExpressionAttributeNames: options?.expressionAttributeNames,
        ExpressionAttributeValues: values,
        Select: "COUNT",
      }),
    );
    return result.Count ?? 0;
  }
}
