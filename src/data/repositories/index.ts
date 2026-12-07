import type { ActivityRepository } from './ActivityRepository';
import { InMemoryActivityRepository } from './InMemoryActivityRepository';

export type { ActivityRepository, ActivityQuery } from './ActivityRepository';

/**
 * Composition root for repositories. Swap the implementation here (e.g. for
 * `SqliteActivityRepository` in Phase 6); nothing else needs to change.
 */
export const activityRepository: ActivityRepository = new InMemoryActivityRepository();
