import { BaseRepository } from "@/lib/dynamo/base.repository";
import { KEYS } from "@/lib/dynamo/types";
import { inverseIso, isoOf } from "@/lib/dynamo/dates";
import type {
  ActionLogItem,
  ActionLogStatus,
  ActionLogActionType,
  EntityType,
} from "@/lib/dynamo/entities";
import { z } from "zod";

export const actionLogStatusSchema = z.enum([
  "EXECUTED",
  "REVERTED",
  "REVERT_BLOCKED",
  "FAILED",
]);

export const actionLogActionTypeSchema = z.enum([
  "CREATE_INVOICE",
  "UPDATE_INVOICE",
  "DELETE_INVOICE",
]);

export const actionLogEntityTypeSchema = z.enum(["Account", "Invoice"]);

export class ActionLogRepository extends BaseRepository {
  static toItem(record: {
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
    createdAt: Date;
    revertedAt: Date | null;
  }): ActionLogItem {
    const createdAtIso = isoOf(record.createdAt);
    return {
      ...KEYS.actionLog(record.id),
      entityType: "ACTION_LOG",
      GSI1PK: "ACTION",
      GSI1SK: `CREATED#${inverseIso(record.createdAt)}#ID#${record.id}`,
      id: record.id,
      command: record.command,
      actionType: record.actionType,
      entityTypeValue: record.entityTypeValue,
      targetId: record.targetId,
      entityLabel: record.entityLabel,
      beforeState: record.beforeState,
      afterState: record.afterState,
      versionAtExecution: record.versionAtExecution,
      status: record.status,
      undoAvailable: record.undoAvailable,
      failureReason: record.failureReason,
      createdAt: createdAtIso,
      revertedAt: record.revertedAt ? isoOf(record.revertedAt) : null,
    };
  }

  async create(item: ActionLogItem): Promise<void> {
    await this.putItem(item);
  }

  async getById(id: string): Promise<ActionLogItem | null> {
    return this.getItem<ActionLogItem>(KEYS.actionLog(id));
  }

  async findLastUndoable(filter?: {
    entityTypeValue?: EntityType;
    actionType?: ActionLogActionType;
  }): Promise<ActionLogItem | null> {
    const expressionValues: Record<string, unknown> = {
      ":status": "EXECUTED",
      ":undo": true,
    };
    const expressionNames: Record<string, string> = {
      "#st": "status",
      "#undo": "undoAvailable",
    };
    let filterExpression = "#st = :status AND #undo = :undo";
    if (filter?.entityTypeValue) {
      filterExpression += " AND entityTypeValue = :et";
      expressionValues[":et"] = filter.entityTypeValue;
    }
    if (filter?.actionType) {
      filterExpression += " AND actionType = :at";
      expressionValues[":at"] = filter.actionType;
    }
    const { items } = await this.queryGSI1<ActionLogItem>("ACTION", {
      scanIndexForward: false,
      limit: 50,
      filterExpression,
      expressionAttributeNames: expressionNames,
      expressionAttributeValues: expressionValues,
    });
    return items[0] ?? null;
  }

  async updateById(
    id: string,
    updates: Partial<Omit<ActionLogItem, "PK" | "SK" | "entityType" | "id">>,
  ): Promise<void> {
    await this.updateItem(KEYS.actionLog(id), updates);
  }

  async list(filter?: {
    status?: ActionLogStatus;
    take?: number;
  }): Promise<ActionLogItem[]> {
    let result;
    if (filter?.status) {
      result = await this.queryGSI1<ActionLogItem>("ACTION", {
        scanIndexForward: false,
        limit: filter.take,
        filterExpression: "#st = :st",
        expressionAttributeNames: { "#st": "status" },
        expressionAttributeValues: { ":st": filter.status },
      });
    } else {
      result = await this.queryGSI1<ActionLogItem>("ACTION", {
        scanIndexForward: false,
        limit: filter?.take,
      });
    }
    return result.items;
  }

  async countAll(): Promise<number> {
    return this.countByGSI1("ACTION");
  }

  async markReverted(id: string, revertedAt: Date): Promise<void> {
    await this.updateItem(KEYS.actionLog(id), {
      status: "REVERTED",
      revertedAt: isoOf(revertedAt),
    });
  }

  async markBlocked(id: string): Promise<void> {
    await this.updateItem(KEYS.actionLog(id), {
      status: "REVERT_BLOCKED",
      undoAvailable: false,
    });
  }

  async markExecuted(id: string, undoAvailable: boolean): Promise<void> {
    await this.updateItem(KEYS.actionLog(id), {
      status: "EXECUTED",
      undoAvailable,
    });
  }
}
