import type { AccountItem } from "@/lib/dynamo/entities";
import { getAppNow } from "@/lib/dates";
import { ConflictError } from "@/lib/data-source/errors";
import type { AccountRepo } from "@/lib/data-source/types";
import type { SessionState } from "@/lib/session/types";

/**
 * In-memory AccountRepo implementation backed by a SessionState.
 * Mirrors the DynamoDB AccountRepository behavior exactly.
 */
export class SessionAccountRepo implements AccountRepo {
  constructor(private readonly state: SessionState) {}

  async create(item: AccountItem): Promise<void> {
    if (this.state.accounts.has(item.id)) {
      throw new Error("Account already exists");
    }
    this.state.accounts.set(item.id, item);
    this.state.accountIdByName.set(item.name, item.id);
  }

  async getById(id: string): Promise<AccountItem | null> {
    return this.state.accounts.get(id) ?? null;
  }

  async findByName(name: string): Promise<AccountItem | null> {
    const id = this.state.accountIdByName.get(name);
    if (!id) return null;
    return this.state.accounts.get(id) ?? null;
  }

  async listAll(): Promise<AccountItem[]> {
    const items = Array.from(this.state.accounts.values());
    items.sort((a, b) => a.name.localeCompare(b.name));
    return items;
  }

  async updateById(
    id: string,
    expectedVersion: number,
    updates: Partial<Omit<AccountItem, "PK" | "SK" | "entityType" | "id">>,
  ): Promise<AccountItem> {
    const current = this.state.accounts.get(id);
    if (!current) throw new ConflictError("Account not found");
    if (current.version !== expectedVersion) throw new ConflictError("Account not found");

    const nextVersion = expectedVersion + 1;
    const nextStatus = (updates.status as string) ?? current.status;
    const nextName = updates.name ?? current.name;

    const updated: AccountItem = {
      ...current,
      ...updates,
      status: nextStatus as AccountItem["status"],
      GSI1SK: `STATUS#${nextStatus}#NAME#${nextName}`,
      version: nextVersion,
      updatedAt: getAppNow().toISOString(),
    };

    this.state.accounts.set(id, updated);

    // Update the name index if the name changed
    if (updates.name && updates.name !== current.name) {
      this.state.accountIdByName.delete(current.name);
      this.state.accountIdByName.set(updates.name, id);
    }

    return updated;
  }
}
