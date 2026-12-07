import { z } from 'zod';

export const ACTIVITY_TYPES = [
  'outdoor_run',
  'indoor_run',
  'walk',
  'skipping',
  'cycling',
  'cardio',
  'custom',
] as const;

export const activityTypeSchema = z.enum(ACTIVITY_TYPES);
export type ActivityType = z.infer<typeof activityTypeSchema>;

/** Activity types where GPS distance and pace are meaningful. */
export const DISTANCE_ACTIVITIES: ReadonlySet<ActivityType> = new Set([
  'outdoor_run',
  'indoor_run',
  'walk',
  'cycling',
]);

/** What an interval workout consisted of, stored with the activity it produced. */
export const intervalSummarySchema = z.object({
  templateName: z.string().max(40),
  exerciseName: z.string().max(30),
  restName: z.string().max(30),
  workSec: z.number().int().nonnegative(),
  restSec: z.number().int().nonnegative(),
  roundsCompleted: z.number().int().nonnegative(),
  totalRounds: z.number().int().positive(),
  intensity: z.enum(['low', 'moderate', 'high']),
  /** True when the workout was ended before the timeline finished. */
  endedEarly: z.boolean(),
});
export type IntervalSummary = z.infer<typeof intervalSummarySchema>;

/**
 * A completed activity: the summary record. GPS points live in their own table
 * (`gps_points`, keyed by activity id) so lists and analytics never load routes.
 */
export const activitySchema = z
  .object({
    id: z.string().min(1),
    type: activityTypeSchema,
    title: z.string().max(80).optional(),
    /** Epoch milliseconds. */
    startedAt: z.number().int().nonnegative(),
    endedAt: z.number().int().nonnegative(),
    /** Moving time in seconds, excluding pauses. */
    durationSec: z.number().nonnegative(),
    distanceM: z.number().nonnegative().optional(),
    /** Seconds per kilometre. */
    avgPaceSecPerKm: z.number().positive().optional(),
    caloriesKcal: z.number().nonnegative(),
    /** Skipping only: manually counted or detected jumps. */
    jumpCount: z.number().int().nonnegative().optional(),
    workoutTemplateId: z.string().optional(),
    intervals: intervalSummarySchema.optional(),
    notes: z.string().max(2000).optional(),
  })
  .refine((a) => a.endedAt >= a.startedAt, {
    message: 'endedAt must be after startedAt',
    path: ['endedAt'],
  });

export type Activity = z.infer<typeof activitySchema>;
