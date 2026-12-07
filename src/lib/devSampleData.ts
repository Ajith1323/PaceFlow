import { estimateCalories } from '@/domain/calculations/calories';
import { addDays, startOfDay } from '@/domain/calculations/stats';
import type { Activity, ActivityType } from '@/domain/models/activity';

import { createId } from './id';

/**
 * DEVELOPMENT ONLY: generates a plausible two-week history so the dashboard can be
 * previewed before real tracking exists. Screens only offer it when `__DEV__` is true;
 * production screens never contain hardcoded workout data.
 */
export function generateSampleActivities(now = Date.now(), weightKg?: number): Activity[] {
  const plan: { daysAgo: number; type: ActivityType; minutes: number; km?: number; hour: number }[] = [
    { daysAgo: 0, type: 'outdoor_run', minutes: 31, km: 5.4, hour: 7 },
    { daysAgo: 1, type: 'skipping', minutes: 15, hour: 18 },
    { daysAgo: 2, type: 'outdoor_run', minutes: 42, km: 7.1, hour: 7 },
    { daysAgo: 3, type: 'cardio', minutes: 34, hour: 19 },
    { daysAgo: 5, type: 'walk', minutes: 48, km: 4.2, hour: 12 },
    { daysAgo: 6, type: 'cycling', minutes: 55, km: 18.5, hour: 9 },
    { daysAgo: 8, type: 'outdoor_run', minutes: 28, km: 5.0, hour: 7 },
    { daysAgo: 10, type: 'skipping', minutes: 12, hour: 18 },
    { daysAgo: 12, type: 'indoor_run', minutes: 25, km: 4.3, hour: 20 },
  ];

  return plan.map(({ daysAgo, type, minutes, km, hour }) => {
    const startedAt = startOfDay(addDays(now, -daysAgo)) + hour * 3_600_000;
    const durationSec = minutes * 60;
    const distanceM = km ? km * 1000 : undefined;
    return {
      id: createId('dev_'),
      type,
      startedAt: Math.min(startedAt, now - durationSec * 1000),
      endedAt: Math.min(startedAt + durationSec * 1000, now),
      durationSec,
      distanceM,
      avgPaceSecPerKm: km ? durationSec / km : undefined,
      caloriesKcal: estimateCalories({ type, durationSec, distanceM, weightKg }),
      jumpCount: type === 'skipping' ? Math.round(minutes * 110) : undefined,
    };
  });
}
