import { z } from 'zod';

import { sanitizeObject } from './sanitize';

export const fitnessLevelSchema = z.enum(['beginner', 'intermediate', 'advanced']);
export type FitnessLevel = z.infer<typeof fitnessLevelSchema>;

export const FITNESS_LEVEL_LABELS: Record<FitnessLevel, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

/**
 * Only what the app needs to estimate calories and personalise plans.
 * Every field except `displayName` is optional: the app works with none of it.
 * Measurements are always stored in metric units.
 */
export const profileSchema = z.object({
  displayName: z.string().trim().min(1).max(40),
  age: z.number().int().min(10).max(110).optional(),
  weightKg: z.number().min(25).max(350).optional(),
  heightCm: z.number().min(100).max(250).optional(),
  fitnessLevel: fitnessLevelSchema.optional(),
});

export type Profile = z.infer<typeof profileSchema>;

export const DEFAULT_PROFILE: Profile = { displayName: 'Athlete' };

/** Restores a profile from storage, keeping valid fields and dropping invalid ones. */
export function sanitizeProfile(input: unknown): Profile {
  return sanitizeObject(profileSchema, input, DEFAULT_PROFILE);
}
