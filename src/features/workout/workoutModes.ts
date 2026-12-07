import type Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { ComponentProps } from 'react';

import type { ColorTokens } from '@/theme/tokens';

export const WORKOUT_MODES = ['run', 'intervals', 'skipping', 'walk', 'cycling', 'indoor_run', 'cardio'] as const;
export type WorkoutMode = (typeof WORKOUT_MODES)[number];

export function isWorkoutMode(value: unknown): value is WorkoutMode {
  return typeof value === 'string' && (WORKOUT_MODES as readonly string[]).includes(value);
}

type ModeMeta = {
  title: string;
  description: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  color: keyof ColorTokens;
  usesGps: boolean;
  /** Development phase that delivers the full experience. */
  phase: number;
};

export const WORKOUT_MODE_META: Record<WorkoutMode, ModeMeta> = {
  run: {
    title: 'Outdoor run',
    description: 'GPS route, live pace and distance, optional intervals',
    icon: 'walk',
    color: 'primary',
    usesGps: true,
    phase: 4,
  },
  intervals: {
    title: 'Interval training',
    description: 'Timed work and recovery with voice cues',
    icon: 'timer',
    color: 'intervals',
    usesGps: false,
    phase: 3,
  },
  skipping: {
    title: 'Skipping',
    description: 'Work/rest rounds and a jump counter',
    icon: 'pulse',
    color: 'skipping',
    usesGps: false,
    phase: 5,
  },
  walk: {
    title: 'Walk',
    description: 'Relaxed GPS-tracked walk',
    icon: 'footsteps',
    color: 'success',
    usesGps: true,
    phase: 4,
  },
  cycling: {
    title: 'Cycling',
    description: 'GPS ride with speed and distance',
    icon: 'bicycle',
    color: 'cycling',
    usesGps: true,
    phase: 4,
  },
  indoor_run: {
    title: 'Indoor run',
    description: 'Treadmill session with manual distance',
    icon: 'fitness',
    color: 'primary',
    usesGps: false,
    phase: 5,
  },
  cardio: {
    title: 'General cardio',
    description: 'Any workout, timed and logged',
    icon: 'heart',
    color: 'danger',
    usesGps: false,
    phase: 5,
  },
};

const GPS_MODE_TYPE = { run: 'outdoor_run', walk: 'walk', cycling: 'cycling' } as const;

/** Where each mode starts: GPS activities share the tracker, intervals have their own list. */
export function openWorkoutMode(mode: WorkoutMode) {
  if (mode === 'intervals') router.push('/intervals');
  else if (mode === 'run' || mode === 'walk' || mode === 'cycling') router.push({ pathname: '/run', params: { type: GPS_MODE_TYPE[mode] } });
  else router.push({ pathname: '/workout/[mode]', params: { mode } });
}
