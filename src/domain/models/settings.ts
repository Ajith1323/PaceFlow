import { z } from 'zod';

import { activityTypeSchema } from './activity';
import { sanitizeObject } from './sanitize';

export const themePreferenceSchema = z.enum(['system', 'light', 'dark']);
export const unitSystemSchema = z.enum(['metric', 'imperial']);
/** Maps to expo-location accuracy levels in Phase 4. Higher = more battery. */
export const gpsAccuracySchema = z.enum(['balanced', 'high', 'best']);
/** How often the voice coach announces distance splits during GPS workouts. */
export const splitAnnouncementSchema = z.enum(['off', 'half', 'full']);

export const COUNTDOWN_OPTIONS = [0, 3, 5, 10] as const;

export const appSettingsSchema = z.object({
  // Appearance
  theme: themePreferenceSchema,
  units: unitSystemSchema,

  // Workout preferences
  preferredActivity: activityTypeSchema,
  weeklyWorkoutTarget: z.number().int().min(1).max(14),
  countdownSec: z.union([z.literal(0), z.literal(3), z.literal(5), z.literal(10)]),
  keepScreenOn: z.boolean(),

  // GPS
  gpsAccuracy: gpsAccuracySchema,
  autoPause: z.boolean(),
  /** Use OpenStreetMap tiles instead of the platform map (no API key needed). */
  useOpenStreetMap: z.boolean(),

  // Audio & haptics
  voiceEnabled: z.boolean(),
  splitAnnouncements: splitAnnouncementSchema,
  /** Lower music volume while the coach is speaking. */
  duckMusic: z.boolean(),
  vibrationEnabled: z.boolean(),

  // Notifications
  notificationsEnabled: z.boolean(),
  workoutReminders: z.boolean(),

  // Data & privacy. Cloud sync is off by default: the app is fully local unless the user opts in.
  cloudSyncEnabled: z.boolean(),
});

export type ThemePreference = z.infer<typeof themePreferenceSchema>;
export type UnitSystem = z.infer<typeof unitSystemSchema>;
export type GpsAccuracy = z.infer<typeof gpsAccuracySchema>;
export type SplitAnnouncement = z.infer<typeof splitAnnouncementSchema>;
export type AppSettings = z.infer<typeof appSettingsSchema>;

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  units: 'metric',
  preferredActivity: 'outdoor_run',
  weeklyWorkoutTarget: 4,
  countdownSec: 3,
  keepScreenOn: true,
  gpsAccuracy: 'high',
  autoPause: false,
  useOpenStreetMap: false,
  voiceEnabled: true,
  splitAnnouncements: 'full',
  duckMusic: true,
  vibrationEnabled: true,
  notificationsEnabled: false,
  workoutReminders: false,
  cloudSyncEnabled: false,
};

/** Restores settings from storage, keeping valid fields and defaulting the rest. */
export function sanitizeSettings(input: unknown): AppSettings {
  return sanitizeObject(appSettingsSchema, input, DEFAULT_SETTINGS);
}
