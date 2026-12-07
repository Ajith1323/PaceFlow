import type { Activity, ActivityType } from '@/domain/models/activity';

export type ActivityQuery = {
  types?: ActivityType[];
  /** Inclusive lower bound on startedAt (epoch ms). */
  from?: number;
  /** Exclusive upper bound on startedAt (epoch ms). */
  to?: number;
  limit?: number;
};

/**
 * Data-access boundary for activities. UI and stores depend on this interface only,
 * so storage can move from memory (Phase 1) to SQLite (Phase 6) and sync (Phase 9)
 * without touching screens.
 */
export interface ActivityRepository {
  list(query?: ActivityQuery): Promise<Activity[]>;
  get(id: string): Promise<Activity | undefined>;
  save(activity: Activity): Promise<void>;
  remove(id: string): Promise<void>;
  removeAll(): Promise<void>;
}
