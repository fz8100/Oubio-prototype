import { BaseRepository } from "@/lib/dynamo/base.repository";
import { KEYS } from "@/lib/dynamo/types";
import { inverseIso, isoOf } from "@/lib/dynamo/dates";
import type {
  PendingActionItem,
  PendingActionStatus,
  EntityType,
} from "@/lib/dynamo/entities";
import { z } from "zod";

export const pendingActionStatusSchema = z.enum([
  "PENDING",
  "CONFIRMED",
  "CANCELLED",
  "EXPIRED",
  "EXECUTED",
]);

export const pendingActionEntityTypeSchema = z.enum(["Account", "Invoice"]);

export class PendingActionRepository extends BaseRepository {
  static toItem(record: {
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
    expiresAt: Date;
    createdAt: Date;
    executedAt: Date | null;
  }): PendingActionItem {
    return {
      ...KEYS.pendingAction(record.id),
      entityType: "PENDING_ACTION",
      GSI1PK: "PENDING",
      GSI1SK: `CREATED#${inverseIso(record.createdAt)}#ID#${record.id}`,
      id: record.id,
      command: record.command,
      actionType: record.actionType,
      entityTypeValue: record.entityTypeValue,
      targetId: record.targetId,
      entityLabel: record.entityLabel,
      expectedVersion: record.expectedVersion,
      resolvedPayload: record.resolvedPayload,
      payloadHash: record.payloadHash,
      payloadSchemaVersion: record.payloadSchemaVersion,
      status: record.status,
      expiresAt: isoOf(record.expiresAt),
      createdAt: isoOf(record.createdAt),
      executedAt: record.executedAt ? isoOf(record.executedAt) : null,
    };
  }

  async create(item: PendingActionItem): Promise<void> {
    await this.putItem(item);
  }

  async getById(id: string): Promise<PendingActionItem | null> {
    return this.getItem<PendingActionItem>(KEYS.pendingAction(id));
  }

  async updateStatus(
    id: string,
    status: PendingActionStatus,
    extra?: { executedAt?: Date },
  ): Promise<void> {
    const data: Record<string, unknown> = { status };
    if (extra?.executedAt) data.executedAt = isoOf(extra.executedAt);
    await this.updateItem(KEYS.pendingAction(id), data);
  }

  async countAll(): Promise<number> {
    return this.countByGSI1("PENDING");
  }

  async listAll(): Promise<PendingActionItem[]> {
    const { items } = await this.queryGSI1<PendingActionItem>("PENDING", {
      scanIndexForward: false,
    });
    return items;
  }
}
