import { activitySchema, type Activity } from '@/domain/models/activity';

import type { ActivityQuery, ActivityRepository } from './ActivityRepository';

/** Volatile store used until the SQLite repository lands in Phase 6, and in tests. */
export class InMemoryActivityRepository implements ActivityRepository {
  private readonly items = new Map<string, Activity>();

  async list(query: ActivityQuery = {}): Promise<Activity[]> {
    const { types, from, to, limit } = query;
    const result = [...this.items.values()]
      .filter((a) => !types || types.includes(a.type))
      .filter((a) => from === undefined || a.startedAt >= from)
      .filter((a) => to === undefined || a.startedAt < to)
      .sort((a, b) => b.startedAt - a.startedAt);
    return limit ? result.slice(0, limit) : result;
  }

  async get(id: string): Promise<Activity | undefined> {
    return this.items.get(id);
  }

  async save(activity: Activity): Promise<void> {
    // Validate at the boundary so invalid data can never reach storage.
    this.items.set(activity.id, activitySchema.parse(activity));
  }

  async remove(id: string): Promise<void> {
    this.items.delete(id);
  }

  async removeAll(): Promise<void> {
    this.items.clear();
  }
}
