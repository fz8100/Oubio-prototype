import type { InvoiceItem } from "@/lib/dynamo/entities";
import { getAppNow } from "@/lib/dates";
import { ConflictError } from "@/lib/data-source/errors";
import type { InvoiceRepo } from "@/lib/data-source/types";
import type { SessionState } from "@/lib/session/types";

/** Parse a number like INV-2026-1054 and return 1054. */
function parseInvoiceNumberSuffix(number: string): number {
  const match = number.match(/INV-\d{4}-(\d+)/);
  return match ? Number(match[1]) : 0;
}

/**
 * In-memory InvoiceRepo implementation backed by a SessionState.
 * Mirrors the DynamoDB InvoiceRepository behavior exactly.
 */
export class SessionInvoiceRepo implements InvoiceRepo {
  constructor(private readonly state: SessionState) {}

  async create(item: InvoiceItem): Promise<void> {
    if (this.state.invoices.has(item.id)) {
      throw new Error("Invoice already exists");
    }
    this.state.invoices.set(item.id, item);
    this.state.invoiceIdByNumber.set(item.invoiceNumber, item.id);

    const existing = this.state.invoiceIdsByAccount.get(item.accountId);
    if (existing) {
      existing.add(item.id);
    } else {
      this.state.invoiceIdsByAccount.set(item.accountId, new Set([item.id]));
    }
  }

  async getById(id: string): Promise<InvoiceItem | null> {
    return this.state.invoices.get(id) ?? null;
  }

  async findByNumber(invoiceNumber: string): Promise<InvoiceItem | null> {
    const id = this.state.invoiceIdByNumber.get(invoiceNumber);
    if (!id) return null;
    return this.state.invoices.get(id) ?? null;
  }

  async listAll(): Promise<InvoiceItem[]> {
    const items = Array.from(this.state.invoices.values());
    items.sort((a, b) => {
      const diff = new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      if (diff !== 0) return diff;
      return b.invoiceNumber.localeCompare(a.invoiceNumber);
    });
    return items;
  }

  async listByAccount(accountId: string): Promise<InvoiceItem[]> {
    const ids = this.state.invoiceIdsByAccount.get(accountId);
    if (!ids || ids.size === 0) return [];
    const items: InvoiceItem[] = [];
    for (const id of ids) {
      const inv = this.state.invoices.get(id);
      if (inv) items.push(inv);
    }
    items.sort((a, b) => {
      const diff = new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      if (diff !== 0) return diff;
      return b.invoiceNumber.localeCompare(a.invoiceNumber);
    });
    return items;
  }

  async listByAccountWithOpenStatus(accountId: string): Promise<InvoiceItem[]> {
    const all = await this.listByAccount(accountId);
    return all.filter((inv) => inv.status === "Pending" || inv.status === "Overdue");
  }

  async listOutstanding(): Promise<InvoiceItem[]> {
    return Array.from(this.state.invoices.values()).filter(
      (inv) => inv.status === "Pending" || inv.status === "Overdue",
    );
  }

  async listRecent(limit: number): Promise<InvoiceItem[]> {
    const all = await this.listAll();
    return all.slice(0, limit);
  }

  async updateById(
    id: string,
    expectedVersion: number,
    updates: Partial<Omit<InvoiceItem, "PK" | "SK" | "entityType" | "id">>,
  ): Promise<InvoiceItem> {
    const current = this.state.invoices.get(id);
    if (!current) throw new ConflictError("Invoice not found");
    if (current.version !== expectedVersion) throw new ConflictError("Invoice not found");

    const nextVersion = expectedVersion + 1;
    const updatedAtIso = getAppNow().toISOString();
    const nextIssuedAt = updates.issuedAt ?? current.issuedAt;
    const nextDueAt = updates.dueAt ?? current.dueAt;
    const inverseUpdated = updatedAtIso.replace(/[T:]/g, "-").replace(/\./g, "-");

    const updated: InvoiceItem = {
      ...current,
      ...updates,
      GSI1SK: `UPDATED#${inverseUpdated}#NUM#${current.invoiceNumber}`,
      GSI3SK: `UPDATED#${inverseUpdated}#NUM#${current.invoiceNumber}`,
      issuedAt: nextIssuedAt,
      dueAt: nextDueAt,
      version: nextVersion,
      updatedAt: updatedAtIso,
    };

    this.state.invoices.set(id, updated);
    return updated;
  }

  async deleteById(id: string, expectedVersion: number): Promise<void> {
    const current = this.state.invoices.get(id);
    if (!current) throw new ConflictError("Invoice not found");
    if (current.version !== expectedVersion) throw new ConflictError("Invoice not found");

    this.state.invoices.delete(id);
    this.state.invoiceIdByNumber.delete(current.invoiceNumber);

    const accountSet = this.state.invoiceIdsByAccount.get(current.accountId);
    if (accountSet) {
      accountSet.delete(id);
    }
  }

  async highestInvoiceNumber(): Promise<string | null> {
    let highest: string | null = null;
    let highestSuffix = 0;
    for (const inv of this.state.invoices.values()) {
      const suffix = parseInvoiceNumberSuffix(inv.invoiceNumber);
      if (suffix > highestSuffix) {
        highestSuffix = suffix;
        highest = inv.invoiceNumber;
      }
    }
    return highest;
  }
}
