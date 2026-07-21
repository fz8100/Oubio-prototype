import type { ActionLogItem } from "@/lib/dynamo/entities";
import type { ActionLogRepo } from "@/lib/data-source/types";
import type { SessionState } from "@/lib/session/types";
import type {
  ActionLogActionType,
  ActionLogStatus,
  EntityType,
} from "@/lib/dynamo/entities";

/**
 * In-memory ActionLogRepo implementation backed by a SessionState.
 * Mirrors the DynamoDB ActionLogRepository behavior exactly.
 */
export class SessionActionLogRepo implements ActionLogRepo {
  constructor(private readonly state: SessionState) {}

  async create(item: ActionLogItem): Promise<void> {
    this.state.actionLogs.set(item.id, item);

    // Update the target index
    const existing = this.state.actionLogIdsByTarget.get(item.targetId) ?? [];
    existing.push(item.id);
    this.state.actionLogIdsByTarget.set(item.targetId, existing);
  }

  async getById(id: string): Promise<ActionLogItem | null> {
    return this.state.actionLogs.get(id) ?? null;
  }

  async findLastUndoable(filter?: {
    entityTypeValue?: EntityType;
    actionType?: ActionLogActionType;
  }): Promise<ActionLogItem | null> {
    const all = Array.from(this.state.actionLogs.values());
    const eligible = all.filter((log) => {
      if (log.status !== "EXECUTED") return false;
      if (!log.undoAvailable) return false;
      if (filter?.entityTypeValue && log.entityTypeValue !== filter.entityTypeValue)
        return false;
      if (filter?.actionType && log.actionType !== filter.actionType) return false;
      return true;
    });
    // Return the most recent (by creation time)
    eligible.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    return eligible[0] ?? null;
  }

  async list(filter?: {
    status?: ActionLogStatus;
    take?: number;
  }): Promise<ActionLogItem[]> {
    let items = Array.from(this.state.actionLogs.values());
    if (filter?.status) {
      items = items.filter((log) => log.status === filter.status);
    }
    items.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    if (filter?.take !== undefined) {
      items = items.slice(0, filter.take);
    }
    return items;
  }

  async listByTarget(targetId: string): Promise<ActionLogItem[]> {
    const ids = this.state.actionLogIdsByTarget.get(targetId);
    if (!ids || ids.length === 0) return [];
    const items: ActionLogItem[] = [];
    for (const id of ids) {
      const log = this.state.actionLogs.get(id);
      if (log) items.push(log);
    }
    // Return in creation order (ascending by createdAt)
    items.sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
    return items;
  }

  async countAll(): Promise<number> {
    return this.state.actionLogs.size;
  }

  async updateById(
    id: string,
    updates: Partial<Omit<ActionLogItem, "PK" | "SK" | "entityType" | "id">>,
  ): Promise<void> {
    const current = this.state.actionLogs.get(id);
    if (!current) throw new Error("Action log not found");
    this.state.actionLogs.set(id, { ...current, ...updates });
  }

  async markReverted(id: string, revertedAt: Date): Promise<void> {
    const current = this.state.actionLogs.get(id);
    if (!current) return;
    this.state.actionLogs.set(id, {
      ...current,
      status: "REVERTED",
      revertedAt: revertedAt.toISOString(),
    });
  }

  async markBlocked(id: string): Promise<void> {
    const current = this.state.actionLogs.get(id);
    if (!current) return;
    this.state.actionLogs.set(id, {
      ...current,
      status: "REVERT_BLOCKED",
      undoAvailable: false,
    });
  }

  async markExecuted(id: string, undoAvailable: boolean): Promise<void> {
    const current = this.state.actionLogs.get(id);
    if (!current) return;
    this.state.actionLogs.set(id, {
      ...current,
      status: "EXECUTED",
      undoAvailable,
    });
  }
}
