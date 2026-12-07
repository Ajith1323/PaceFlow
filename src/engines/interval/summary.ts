import { estimateIntervalCalories } from '@/domain/calculations/calories';
import type { Activity } from '@/domain/models/activity';
import type { WorkoutTemplate } from '@/domain/models/workoutTemplate';

import { snapshot, type EngineState } from './engine';
import { timeByKind, type Timeline } from './timeline';

export type WorkoutSummary = {
  durationSec: number;
  roundsCompleted: number;
  totalRounds: number;
  caloriesKcal: number;
  endedEarly: boolean;
  msByKind: ReturnType<typeof timeByKind>;
};

/** Summary of a finished (or in-progress) interval workout. */
export function summarizeWorkout(params: {
  template: WorkoutTemplate;
  timeline: Timeline;
  engine: EngineState;
  now: number;
  weightKg?: number;
}): WorkoutSummary {
  const { template, timeline, engine, now, weightKg } = params;
  const snap = snapshot(engine, timeline, now);
  const msByKind = timeByKind(timeline, snap.positionMs, engine.skipped);
  return {
    durationSec: Math.round(snap.elapsedMs / 1000),
    roundsCompleted: snap.roundsCompleted,
    totalRounds: timeline.totalRounds,
    caloriesKcal: estimateIntervalCalories({ msByKind, intensity: template.intensity, weightKg }),
    endedEarly: engine.finishReason === 'ended',
    msByKind,
  };
}

/** Builds the activity record saved when the user keeps a finished workout. */
export function buildIntervalActivity(params: {
  id: string;
  template: WorkoutTemplate;
  timeline: Timeline;
  engine: EngineState;
  now: number;
  weightKg?: number;
  notes?: string;
}): Activity {
  const { id, template, engine, now, notes } = params;
  const summary = summarizeWorkout(params);
  const endedAt = engine.finishedAt ?? now;
  const startedAt = Math.min(engine.startedAt ?? endedAt, endedAt);
  const trimmedNotes = notes?.trim();
  return {
    id,
    type: template.activityType,
    title: template.name,
    startedAt,
    endedAt,
    durationSec: summary.durationSec,
    caloriesKcal: summary.caloriesKcal,
    workoutTemplateId: template.id,
    intervals: {
      templateName: template.name,
      exerciseName: template.exerciseName,
      restName: template.restName,
      workSec: template.workSec,
      restSec: template.restSec,
      roundsCompleted: summary.roundsCompleted,
      totalRounds: summary.totalRounds,
      intensity: template.intensity,
      endedEarly: summary.endedEarly,
    },
    notes: trimmedNotes ? trimmedNotes.slice(0, 2000) : undefined,
  };
}
