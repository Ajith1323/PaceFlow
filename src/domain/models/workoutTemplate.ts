import { z } from 'zod';

import { activityTypeSchema } from './activity';
import { sanitizeObject } from './sanitize';

export const PRESET_KEYS = ['beginner', 'easy', 'intermediate', 'advanced'] as const;
export const presetKeySchema = z.enum(PRESET_KEYS);
export type PresetKey = z.infer<typeof presetKeySchema>;

export const intensitySchema = z.enum(['low', 'moderate', 'high']);
export type Intensity = z.infer<typeof intensitySchema>;

export const INTENSITY_LABELS: Record<Intensity, string> = {
  low: 'Low',
  moderate: 'Moderate',
  high: 'High',
};

/** Limits shared by the schema and the editor's steppers. */
export const TEMPLATE_LIMITS = {
  workSec: { min: 5, max: 60 * 60 },
  restSec: { min: 0, max: 60 * 60 },
  warmupSec: { min: 0, max: 60 * 60 },
  cooldownSec: { min: 0, max: 60 * 60 },
  rounds: { min: 1, max: 50 },
} as const;

const seconds = (k: keyof typeof TEMPLATE_LIMITS) =>
  z.number().int().min(TEMPLATE_LIMITS[k].min).max(TEMPLATE_LIMITS[k].max);

/**
 * An interval workout: warm-up → (work → rest) × rounds → cool-down.
 * Maps to the `workout_templates` table in Phase 6.
 */
export const workoutTemplateSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(40),
  exerciseName: z.string().trim().min(1).max(30),
  restName: z.string().trim().min(1).max(30),
  workSec: seconds('workSec'),
  restSec: seconds('restSec'),
  rounds: seconds('rounds'),
  warmupSec: seconds('warmupSec'),
  cooldownSec: seconds('cooldownSec'),
  intensity: intensitySchema,
  /** Per-workout switches; the global settings must also be on. */
  voice: z.boolean(),
  vibration: z.boolean(),
  /** Activity type the finished workout is saved as. */
  activityType: activityTypeSchema,
  /** Set on the four built-in presets so they can be reset to their defaults. */
  presetKey: presetKeySchema.optional(),
  updatedAt: z.number().int().nonnegative(),
});

export type WorkoutTemplate = z.infer<typeof workoutTemplateSchema>;

const BASE = {
  exerciseName: 'Run',
  restName: 'Walk',
  warmupSec: 5 * 60,
  cooldownSec: 5 * 60,
  voice: true,
  vibration: true,
  activityType: 'outdoor_run',
  updatedAt: 0,
} as const;

/** Built-in presets. Users can edit them and reset them to these values. */
export const PRESET_DEFAULTS: Record<PresetKey, WorkoutTemplate> = {
  beginner: {
    ...BASE,
    id: 'preset-beginner',
    presetKey: 'beginner',
    name: 'Beginner',
    workSec: 60,
    restSec: 120,
    rounds: 6,
    intensity: 'low',
  },
  easy: {
    ...BASE,
    id: 'preset-easy',
    presetKey: 'easy',
    name: 'Easy',
    workSec: 120,
    restSec: 60,
    rounds: 8,
    intensity: 'moderate',
  },
  intermediate: {
    ...BASE,
    id: 'preset-intermediate',
    presetKey: 'intermediate',
    name: 'Intermediate',
    workSec: 180,
    restSec: 60,
    rounds: 6,
    intensity: 'moderate',
  },
  advanced: {
    ...BASE,
    id: 'preset-advanced',
    presetKey: 'advanced',
    name: 'Advanced',
    workSec: 300,
    restSec: 60,
    rounds: 5,
    intensity: 'high',
  },
};

/** Starting point for a new custom workout. */
export function newCustomTemplate(id: string, now: number): WorkoutTemplate {
  return {
    ...BASE,
    id,
    name: 'My workout',
    workSec: 60,
    restSec: 60,
    rounds: 5,
    intensity: 'moderate',
    updatedAt: now,
  };
}

/** Restores a stored template; returns undefined when it can't be salvaged (e.g. no id). */
export function sanitizeTemplate(input: unknown): WorkoutTemplate | undefined {
  const raw = input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
  if (typeof raw.id !== 'string' || !raw.id) return undefined;
  const presetKey = presetKeySchema.safeParse(raw.presetKey);
  const fallback = presetKey.success
    ? PRESET_DEFAULTS[presetKey.data]
    : newCustomTemplate(raw.id, 0);
  return sanitizeObject(workoutTemplateSchema, raw, { ...fallback, id: raw.id });
}
