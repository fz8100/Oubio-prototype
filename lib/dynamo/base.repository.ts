import { QueryCommand } from "@aws-sdk/lib-dynamodb";
import { docClient } from "@/lib/dynamo/client";
import { BaseCrudRepository, type QueryResult } from "@/lib/dynamo/base-crud.repository";

type GSIIndex = "GSI1" | "GSI2" | "GSI3";

export class BaseRepository extends BaseCrudRepository {
  protected async queryIndex<T>(
    indexName: GSIIndex,
    pk: string,
    options?: {
      sk?: string;
      skBeginsWith?: string;
      skBetween?: { start: string; end: string };
      filterExpression?: string;
      expressionAttributeNames?: Record<string, string>;
      expressionAttributeValues?: Record<string, unknown>;
      limit?: number;
      scanIndexForward?: boolean;
      exclusiveStartKey?: Record<string, unknown>;
    },
  ): Promise<QueryResult<T>> {
    const pkAttr = `${indexName}PK`;
    const skAttr = `${indexName}SK`;
    let keyExpression = `${pkAttr} = :pk`;
    const values: Record<string, unknown> = { ":pk": pk };
    if (options?.sk) {
      keyExpression += ` AND ${skAttr} = :sk`;
      values[":sk"] = options.sk;
    } else if (options?.skBeginsWith) {
      keyExpression += ` AND begins_with(${skAttr}, :skPrefix)`;
      values[":skPrefix"] = options.skBeginsWith;
    } else if (options?.skBetween) {
      keyExpression += ` AND ${skAttr} BETWEEN :skStart AND :skEnd`;
      values[":skStart"] = options.skBetween.start;
      values[":skEnd"] = options.skBetween.end;
    }
    if (options?.expressionAttributeValues) {
      Object.assign(values, options.expressionAttributeValues);
    }
    const result = await docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        IndexName: indexName,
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

  protected async queryGSI1<T>(
    GSI1PK: string,
    options?: {
      GSI1SK?: string;
      GSI1SKBeginsWith?: string;
      filterExpression?: string;
      expressionAttributeNames?: Record<string, string>;
      expressionAttributeValues?: Record<string, unknown>;
      limit?: number;
      scanIndexForward?: boolean;
      exclusiveStartKey?: Record<string, unknown>;
    },
  ): Promise<QueryResult<T>> {
    return this.queryIndex<T>("GSI1", GSI1PK, {
      sk: options?.GSI1SK,
      skBeginsWith: options?.GSI1SKBeginsWith,
      filterExpression: options?.filterExpression,
      expressionAttributeNames: options?.expressionAttributeNames,
      expressionAttributeValues: options?.expressionAttributeValues,
      limit: options?.limit,
      scanIndexForward: options?.scanIndexForward,
      exclusiveStartKey: options?.exclusiveStartKey,
    });
  }

  protected async queryGSI2<T>(
    GSI2PK: string,
    options?: {
      GSI2SK?: string;
      GSI2SKBeginsWith?: string;
      filterExpression?: string;
      expressionAttributeNames?: Record<string, string>;
      expressionAttributeValues?: Record<string, unknown>;
      limit?: number;
      scanIndexForward?: boolean;
      exclusiveStartKey?: Record<string, unknown>;
    },
  ): Promise<QueryResult<T>> {
    return this.queryIndex<T>("GSI2", GSI2PK, {
      sk: options?.GSI2SK,
      skBeginsWith: options?.GSI2SKBeginsWith,
      filterExpression: options?.filterExpression,
      expressionAttributeNames: options?.expressionAttributeNames,
      expressionAttributeValues: options?.expressionAttributeValues,
      limit: options?.limit,
      scanIndexForward: options?.scanIndexForward,
      exclusiveStartKey: options?.exclusiveStartKey,
    });
  }

  protected async queryGSI3<T>(
    GSI3PK: string,
    options?: {
      GSI3SK?: string;
      GSI3SKBeginsWith?: string;
      filterExpression?: string;
      expressionAttributeNames?: Record<string, string>;
      expressionAttributeValues?: Record<string, unknown>;
      limit?: number;
      scanIndexForward?: boolean;
      exclusiveStartKey?: Record<string, unknown>;
    },
  ): Promise<QueryResult<T>> {
    return this.queryIndex<T>("GSI3", GSI3PK, {
      sk: options?.GSI3SK,
      skBeginsWith: options?.GSI3SKBeginsWith,
      filterExpression: options?.filterExpression,
      expressionAttributeNames: options?.expressionAttributeNames,
      expressionAttributeValues: options?.expressionAttributeValues,
      limit: options?.limit,
      scanIndexForward: options?.scanIndexForward,
      exclusiveStartKey: options?.exclusiveStartKey,
    });
  }

  protected async countByPK(
    PK: string,
    options?: { SKBeginsWith?: string },
  ): Promise<number> {
    return this.queryCount(PK, { SKBeginsWith: options?.SKBeginsWith });
  }

  protected async countByGSI1(
    GSI1PK: string,
    options?: {
      GSI1SKBeginsWith?: string;
      filterExpression?: string;
      expressionAttributeNames?: Record<string, string>;
      expressionAttributeValues?: Record<string, unknown>;
    },
  ): Promise<number> {
    let keyExpression = "GSI1PK = :pk";
    const values: Record<string, unknown> = { ":pk": GSI1PK };
    if (options?.GSI1SKBeginsWith) {
      keyExpression += " AND begins_with(GSI1SK, :skPrefix)";
      values[":skPrefix"] = options.GSI1SKBeginsWith;
    }
    if (options?.expressionAttributeValues) {
      Object.assign(values, options.expressionAttributeValues);
    }
    const result = await docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        IndexName: "GSI1",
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
