import { estimateCalories } from '@/domain/calculations/calories';
import type { Activity, ActivityType, IntervalSummary } from '@/domain/models/activity';

import { stopwatchElapsed, type Stopwatch } from './stopwatch';
import { averagePaceSecPerKm, type TrackState } from './track';

export type GpsActivityType = Extract<ActivityType, 'outdoor_run' | 'walk' | 'cycling'>;

export type RunStats = {
  /** Time counted for the activity: moving time with auto-pause, else active time. */
  durationMs: number;
  /** Active time (stopwatch, manual pauses excluded). */
  activeMs: number;
  movingMs: number;
  distanceM: number;
  avgPaceSecPerKm?: number;
  avgSpeedMps: number;
  caloriesKcal: number;
};

/** Live and final statistics for a GPS activity. */
export function runStats(params: {
  type: GpsActivityType;
  clock: Stopwatch;
  track: TrackState;
  now: number;
  autoPause: boolean;
  weightKg?: number;
}): RunStats {
  const { type, clock, track, now, autoPause, weightKg } = params;
  const activeMs = stopwatchElapsed(clock, now);
  // Auto-pause counts only moving time, but never more than the stopwatch.
  const durationMs = autoPause ? Math.min(track.movingMs, activeMs) : activeMs;
  const distanceM = track.distanceM;
  return {
    durationMs,
    activeMs,
    movingMs: track.movingMs,
    distanceM,
    avgPaceSecPerKm: averagePaceSecPerKm(distanceM, durationMs),
    avgSpeedMps: durationMs > 0 ? distanceM / (durationMs / 1000) : 0,
    caloriesKcal: estimateCalories({ type, durationSec: durationMs / 1000, distanceM, weightKg }),
  };
}

/** The activity saved when the user keeps a finished GPS workout. */
export function buildRunActivity(params: {
  id: string;
  type: GpsActivityType;
  clock: Stopwatch;
  track: TrackState;
  now: number;
  autoPause: boolean;
  weightKg?: number;
  title?: string;
  notes?: string;
  intervals?: IntervalSummary;
  workoutTemplateId?: string;
}): Activity {
  const stats = runStats(params);
  const endedAt = params.clock.finishedAt ?? params.now;
  const notes = params.notes?.trim();
  return {
    id: params.id,
    type: params.type,
    title: params.title,
    startedAt: Math.min(params.clock.startedAt, endedAt),
    endedAt,
    durationSec: Math.round(stats.durationMs / 1000),
    distanceM: Math.round(stats.distanceM * 10) / 10,
    avgPaceSecPerKm: stats.avgPaceSecPerKm,
    caloriesKcal: stats.caloriesKcal,
    intervals: params.intervals,
    workoutTemplateId: params.workoutTemplateId,
    notes: notes ? notes.slice(0, 2000) : undefined,
  };
}
