import type { TrackPoint } from './track';

export type Split = {
  /** 1-based split number. */
  index: number;
  /** Split length in metres (the last split may be partial). */
  distanceM: number;
  /** Time taken for this split, ms (pauses excluded). */
  durationMs: number;
  /** Seconds per km for this split. */
  paceSecPerKm: number;
  partial: boolean;
};

/**
 * Splits every `splitM` metres (1000 for km, 1609.344 for miles). Crossing times are
 * interpolated between points, and time between segments (pauses) is excluded.
 */
export function computeSplits(points: readonly TrackPoint[], splitM = 1000, includePartial = true): Split[] {
  if (points.length < 2) return [];
  const splits: Split[] = [];
  let activeMs = 0;
  let splitStartMs = 0;
  let splitStartDist = 0;
  let next = splitM;

  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    if (b.segment !== a.segment) continue; // pause gap: no time, no distance
    const legMs = b.timestamp - a.timestamp;
    const legDist = b.distanceM - a.distanceM;
    while (legDist > 0 && b.distanceM >= next) {
      const f = (next - a.distanceM) / legDist;
      const tAtCross = activeMs + f * legMs;
      const durationMs = tAtCross - splitStartMs;
      splits.push({ index: splits.length + 1, distanceM: splitM, durationMs, paceSecPerKm: durationMs / 1000 / (splitM / 1000), partial: false });
      splitStartMs = tAtCross;
      splitStartDist = next;
      next += splitM;
    }
    activeMs += legMs;
  }

  const last = points.at(-1)!;
  const rest = last.distanceM - splitStartDist;
  if (includePartial && rest >= 50) {
    const durationMs = activeMs - splitStartMs;
    splits.push({ index: splits.length + 1, distanceM: rest, durationMs, paceSecPerKm: durationMs / 1000 / (rest / 1000), partial: true });
  }
  return splits;
}
