import type { TrackPoint } from '@/engines/gps/track';

/**
 * GPS routes are stored separately from activities (the `gps_points` table in
 * Phase 6), so activity lists and analytics never load route data.
 */
export interface RouteRepository {
  save(activityId: string, points: readonly TrackPoint[]): Promise<void>;
  get(activityId: string): Promise<TrackPoint[] | undefined>;
  remove(activityId: string): Promise<void>;
  removeAll(): Promise<void>;
}

export class InMemoryRouteRepository implements RouteRepository {
  private readonly routes = new Map<string, TrackPoint[]>();

  async save(activityId: string, points: readonly TrackPoint[]) {
    this.routes.set(activityId, [...points]);
  }

  async get(activityId: string) {
    return this.routes.get(activityId);
  }

  async remove(activityId: string) {
    this.routes.delete(activityId);
  }

  async removeAll() {
    this.routes.clear();
  }
}
