import { BaseRepository } from "@/lib/dynamo/base.repository";
import { KEYS } from "@/lib/dynamo/types";
import { isoOf } from "@/lib/dynamo/dates";
import type { AccountItem, AccountStatus } from "@/lib/dynamo/entities";
import { z } from "zod";

export const accountStatusSchema = z.enum(["Lead", "Active", "At Risk", "Churned"]);

export const accountPlanSchema = z.enum(["Starter", "Growth", "Scale"]);

export class AccountRepository extends BaseRepository {
  static toItem(record: {
    id: string;
    name: string;
    industry: string;
    ownerName: string;
    status: AccountStatus;
    plan: "Starter" | "Growth" | "Scale";
    mrrCents: number;
    contactName: string;
    contactEmail: string;
    version: number;
    createdAt: Date;
    updatedAt: Date;
  }): AccountItem {
    const updatedIso = isoOf(record.updatedAt);
    return {
      ...KEYS.account(record.id),
      entityType: "ACCOUNT",
      GSI1PK: "ACCOUNT",
      GSI1SK: `STATUS#${record.status}#NAME#${record.name}`,
      GSI2PK: `ACCNAME#${record.name}`,
      GSI2SK: `ACCNAME#${record.name}`,
      id: record.id,
      name: record.name,
      industry: record.industry,
      ownerName: record.ownerName,
      status: record.status,
      plan: record.plan,
      mrrCents: record.mrrCents,
      contactName: record.contactName,
      contactEmail: record.contactEmail,
      version: record.version,
      createdAt: isoOf(record.createdAt),
      updatedAt: updatedIso,
    };
  }

  async create(item: AccountItem): Promise<void> {
    await this.putItemIfAbsent(item);
  }

  async getById(id: string): Promise<AccountItem | null> {
    return this.getItem<AccountItem>(KEYS.account(id));
  }

  async findByName(name: string): Promise<AccountItem | null> {
    const { items } = await this.queryGSI2<AccountItem>(`ACCNAME#${name}`);
    return items[0] ?? null;
  }

  async listAll(): Promise<AccountItem[]> {
    const { items } = await this.queryGSI1<AccountItem>("ACCOUNT");
    return items;
  }

  async updateById(
    id: string,
    expectedVersion: number,
    updates: Partial<Omit<AccountItem, "PK" | "SK" | "entityType" | "id">>,
  ): Promise<AccountItem> {
    const current = await this.getById(id);
    if (!current) throw new Error("Account not found");

    const nextVersion = expectedVersion + 1;
    const nextStatus = updates.status ?? current.status;
    const nextName = updates.name ?? current.name;
    const data: Record<string, unknown> = {
      ...updates,
      version: nextVersion,
      updatedAt: new Date().toISOString(),
    };

    await this.updateItem(KEYS.account(id), data, {
      expression: "attribute_exists(PK) AND #v = :expectedVersion",
      attributeNames: { "#v": "version" },
      attributeValues: { ":expectedVersion": expectedVersion },
    });

    return {
      ...current,
      ...updates,
      GSI1SK: `STATUS#${nextStatus}#NAME#${nextName}`,
      version: nextVersion,
      updatedAt: data.updatedAt as string,
    };
  }
}
