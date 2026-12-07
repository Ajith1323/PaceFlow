import type { ActivityType } from '../models/activity';

/** Used when the user has not entered a weight. Results are then flagged as rough estimates. */
export const DEFAULT_WEIGHT_KG = 70;

/**
 * Typical MET values (Compendium of Physical Activities, rounded).
 * Running is speed-dependent, see `runningMet`.
 */
const BASE_MET: Record<ActivityType, number> = {
  outdoor_run: 9.8,
  indoor_run: 9.0,
  walk: 3.5,
  skipping: 11.0,
  cycling: 7.5,
  cardio: 7.0,
  custom: 6.0,
};

/** Approximate running MET from speed in km/h (linear fit over 6–16 km/h). */
export function runningMet(speedKmh: number): number {
  if (speedKmh <= 0) return 1;
  if (speedKmh < 6.5) return 3.5 + 0.6 * Math.max(0, speedKmh - 3); // brisk walk zone
  return Math.min(19, 1.0 * speedKmh); // ≈1 MET per km/h is a well-known running rule of thumb
}

export function metFor(type: ActivityType, speedKmh?: number): number {
  if ((type === 'outdoor_run' || type === 'indoor_run') && speedKmh && speedKmh > 0) {
    return runningMet(speedKmh);
  }
  return BASE_MET[type];
}

/** kcal = MET × weight(kg) × hours. Always an estimate. */
export function estimateCalories(params: {
  type: ActivityType;
  durationSec: number;
  weightKg?: number;
  distanceM?: number;
}): number {
  const { type, durationSec, distanceM } = params;
  if (durationSec <= 0) return 0;
  const weight = params.weightKg ?? DEFAULT_WEIGHT_KG;
  const hours = durationSec / 3600;
  const speedKmh = distanceM ? distanceM / 1000 / hours : undefined;
  return Math.round(metFor(type, speedKmh) * weight * hours);
}
