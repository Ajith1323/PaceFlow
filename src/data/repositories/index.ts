import type { ActivityRepository } from './ActivityRepository';
import { InMemoryActivityRepository } from './InMemoryActivityRepository';
import { InMemoryRouteRepository, type RouteRepository } from './RouteRepository';

export type { ActivityRepository, ActivityQuery } from './ActivityRepository';
export type { RouteRepository } from './RouteRepository';

/**
 * Composition root for repositories. Swap the implementations here (e.g. for
 * SQLite in Phase 6); nothing else needs to change.
 */
export const activityRepository: ActivityRepository = new InMemoryActivityRepository();
export const routeRepository: RouteRepository = new InMemoryRouteRepository();
