import { BaseRepository } from "@/lib/dynamo/base.repository";
import { KEYS } from "@/lib/dynamo/types";
import { isoOf, inverseIso } from "@/lib/dynamo/dates";
import type { InvoiceItem, InvoiceStatus } from "@/lib/dynamo/entities";
import { z } from "zod";

export const invoiceStatusSchema = z.enum(["Draft", "Pending", "Overdue", "Paid"]);

export class InvoiceRepository extends BaseRepository {
  static toItem(record: {
    id: string;
    invoiceNumber: string;
    accountId: string;
    amountCents: number;
    status: InvoiceStatus;
    issuedAt: Date;
    dueAt: Date;
    description: string;
    version: number;
    createdAt: Date;
    updatedAt: Date;
  }): InvoiceItem {
    const updatedIso = isoOf(record.updatedAt);
    return {
      ...KEYS.invoice(record.id),
      entityType: "INVOICE",
      GSI1PK: "INVOICE",
      GSI1SK: `UPDATED#${inverseIso(record.updatedAt)}#NUM#${record.invoiceNumber}`,
      GSI2PK: `INVNUM#${record.invoiceNumber}`,
      GSI2SK: `INVNUM#${record.invoiceNumber}`,
      GSI3PK: `ACC#${record.accountId}`,
      GSI3SK: `UPDATED#${inverseIso(record.updatedAt)}#NUM#${record.invoiceNumber}`,
      id: record.id,
      invoiceNumber: record.invoiceNumber,
      accountId: record.accountId,
      amountCents: record.amountCents,
      status: record.status,
      issuedAt: isoOf(record.issuedAt),
      dueAt: isoOf(record.dueAt),
      description: record.description,
      version: record.version,
      createdAt: isoOf(record.createdAt),
      updatedAt: updatedIso,
    };
  }

  async create(item: InvoiceItem): Promise<void> {
    await this.putItemIfAbsent(item);
  }

  async getById(id: string): Promise<InvoiceItem | null> {
    return this.getItem<InvoiceItem>(KEYS.invoice(id));
  }

  async findByNumber(invoiceNumber: string): Promise<InvoiceItem | null> {
    const { items } = await this.queryGSI2<InvoiceItem>(`INVNUM#${invoiceNumber}`);
    return items[0] ?? null;
  }

  async listByAccount(accountId: string): Promise<InvoiceItem[]> {
    const { items } = await this.queryGSI3<InvoiceItem>(`ACC#${accountId}`);
    return items;
  }

  async listByAccountWithOpenStatus(accountId: string): Promise<InvoiceItem[]> {
    const { items } = await this.queryGSI3<InvoiceItem>(`ACC#${accountId}`, {
      filterExpression: "#st IN (:pending, :overdue)",
      expressionAttributeNames: { "#st": "status" },
      expressionAttributeValues: { ":pending": "Pending", ":overdue": "Overdue" },
    });
    return items;
  }

  async listAll(): Promise<InvoiceItem[]> {
    const { items } = await this.queryGSI1<InvoiceItem>("INVOICE", {
      scanIndexForward: false,
    });
    return items;
  }

  async listRecent(limit: number): Promise<InvoiceItem[]> {
    const { items } = await this.queryGSI1<InvoiceItem>("INVOICE", {
      scanIndexForward: false,
      limit,
    });
    return items;
  }

  async listOutstanding(): Promise<InvoiceItem[]> {
    const { items } = await this.queryGSI1<InvoiceItem>("INVOICE", {
      filterExpression: "#st IN (:pending, :overdue)",
      expressionAttributeNames: { "#st": "status" },
      expressionAttributeValues: { ":pending": "Pending", ":overdue": "Overdue" },
    });
    return items;
  }

  async updateById(
    id: string,
    expectedVersion: number,
    updates: Partial<Omit<InvoiceItem, "PK" | "SK" | "entityType" | "id">>,
  ): Promise<InvoiceItem> {
    const current = await this.getById(id);
    if (!current) throw new Error("Invoice not found");

    const nextVersion = expectedVersion + 1;
    const updatedAtIso = new Date().toISOString();
    const nextIssuedAt = updates.issuedAt ?? current.issuedAt;
    const nextDueAt = updates.dueAt ?? current.dueAt;
    const data: Record<string, unknown> = {
      ...updates,
      version: nextVersion,
      updatedAt: updatedAtIso,
      GSI1SK: `UPDATED#${inverseIso(new Date(updatedAtIso))}#NUM#${current.invoiceNumber}`,
      GSI3SK: `UPDATED#${inverseIso(new Date(updatedAtIso))}#NUM#${current.invoiceNumber}`,
    };

    await this.updateItem(KEYS.invoice(id), data, {
      expression: "attribute_exists(PK) AND #v = :expectedVersion",
      attributeNames: { "#v": "version" },
      attributeValues: { ":expectedVersion": expectedVersion },
    });

    return {
      ...current,
      ...updates,
      issuedAt: nextIssuedAt,
      dueAt: nextDueAt,
      GSI1SK: data.GSI1SK as string,
      GSI3SK: data.GSI3SK as string,
      version: nextVersion,
      updatedAt: updatedAtIso,
    };
  }

  async deleteById(id: string, expectedVersion: number): Promise<void> {
    await this.updateItem(
      KEYS.invoice(id),
      {},
      {
        expression: "attribute_exists(PK) AND #v = :expectedVersion",
        attributeNames: { "#v": "version" },
        attributeValues: { ":expectedVersion": expectedVersion },
      },
    );
    await this.deleteItem(KEYS.invoice(id));
  }

  async highestInvoiceNumber(): Promise<string | null> {
    const { items } = await this.queryGSI1<InvoiceItem>("INVOICE", {
      scanIndexForward: false,
      limit: 1,
    });
    return items[0]?.invoiceNumber ?? null;
  }
}
