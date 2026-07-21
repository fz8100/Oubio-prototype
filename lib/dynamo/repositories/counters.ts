import { BaseRepository } from "@/lib/dynamo/base.repository";
import { KEYS } from "@/lib/dynamo/types";
import type { MetaItem } from "@/lib/dynamo/entities";

export class CounterRepository extends BaseRepository {
  async getNext(): Promise<number> {
    const current = await this.getItem<MetaItem>(KEYS.meta());
    return (current?.value ?? 0) + 1;
  }

  async setNext(value: number): Promise<void> {
    const item: MetaItem = {
      ...KEYS.meta(),
      entityType: "META",
      value,
    };
    await this.putItem(item);
  }

  async reset(): Promise<void> {
    const item: MetaItem = {
      ...KEYS.meta(),
      entityType: "META",
      value: 0,
    };
    await this.putItem(item);
  }
}
