import type { PendingActionItem } from "@/lib/dynamo/entities";
import type { PendingActionRepo } from "@/lib/data-source/types";
import type { SessionState } from "@/lib/session/types";
import type { PendingActionStatus } from "@/lib/dynamo/entities";

/**
 * In-memory PendingActionRepo implementation backed by a SessionState.
 * Mirrors the DynamoDB PendingActionRepository behavior exactly.
 */
export class SessionPendingActionRepo implements PendingActionRepo {
  constructor(private readonly state: SessionState) {}

  async create(item: PendingActionItem): Promise<void> {
    this.state.pendingActions.set(item.id, item);
  }

  async getById(id: string): Promise<PendingActionItem | null> {
    return this.state.pendingActions.get(id) ?? null;
  }

  async listAll(): Promise<PendingActionItem[]> {
    const items = Array.from(this.state.pendingActions.values());
    items.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    return items;
  }

  async countAll(): Promise<number> {
    return this.state.pendingActions.size;
  }

  async updateStatus(
    id: string,
    status: PendingActionStatus,
    extra?: { executedAt?: Date },
  ): Promise<void> {
    const current = this.state.pendingActions.get(id);
    if (!current) throw new Error("Pending action not found");
    const updated = {
      ...current,
      status,
      ...(extra?.executedAt ? { executedAt: extra.executedAt.toISOString() } : {}),
    };
    this.state.pendingActions.set(id, updated);
  }
}
