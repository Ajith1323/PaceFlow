import { z } from 'zod';

/**
 * Only what the app needs to estimate calories and personalise plans.
 * Every field except `displayName` is optional: the app works with none of it.
 */
export const profileSchema = z.object({
  displayName: z.string().trim().min(1).max(40),
  age: z.number().int().min(10).max(110).optional(),
  weightKg: z.number().min(25).max(350).optional(),
  heightCm: z.number().min(100).max(250).optional(),
  fitnessLevel: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
});

export type Profile = z.infer<typeof profileSchema>;

export const DEFAULT_PROFILE: Profile = { displayName: 'Athlete' };
