import { z } from 'zod';

export const themePreferenceSchema = z.enum(['system', 'light', 'dark']);
export const unitSystemSchema = z.enum(['metric', 'imperial']);
export const gpsAccuracySchema = z.enum(['balanced', 'high', 'best']);

export const appSettingsSchema = z.object({
  theme: themePreferenceSchema,
  units: unitSystemSchema,
  gpsAccuracy: gpsAccuracySchema,
  voiceEnabled: z.boolean(),
  vibrationEnabled: z.boolean(),
  notificationsEnabled: z.boolean(),
  /** Cloud sync is off by default: the app is fully local unless the user opts in. */
  cloudSyncEnabled: z.boolean(),
});

export type ThemePreference = z.infer<typeof themePreferenceSchema>;
export type UnitSystem = z.infer<typeof unitSystemSchema>;
export type AppSettings = z.infer<typeof appSettingsSchema>;

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  units: 'metric',
  gpsAccuracy: 'high',
  voiceEnabled: true,
  vibrationEnabled: true,
  notificationsEnabled: false,
  cloudSyncEnabled: false,
};
