import { weeklyGoalProgress } from '../calculations/stats';
import { DEFAULT_PROFILE, sanitizeProfile } from '../models/profile';
import { DEFAULT_SETTINGS, sanitizeSettings } from '../models/settings';

describe('sanitizeSettings', () => {
  it('returns defaults for missing or garbage input', () => {
    expect(sanitizeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings('nope')).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps valid fields and replaces invalid ones individually', () => {
    const s = sanitizeSettings({ theme: 'dark', units: 'parsecs', weeklyWorkoutTarget: 99, countdownSec: 5 });
    expect(s.theme).toBe('dark');
    expect(s.units).toBe(DEFAULT_SETTINGS.units);
    expect(s.weeklyWorkoutTarget).toBe(DEFAULT_SETTINGS.weeklyWorkoutTarget);
    expect(s.countdownSec).toBe(5);
  });

  it('fills settings added in newer versions from defaults', () => {
    const oldVersion = { theme: 'light', units: 'imperial', voiceEnabled: false };
    const s = sanitizeSettings(oldVersion);
    expect(s).toEqual({ ...DEFAULT_SETTINGS, theme: 'light', units: 'imperial', voiceEnabled: false });
  });

  it('drops unknown keys', () => {
    expect(sanitizeSettings({ hacked: true })).not.toHaveProperty('hacked');
  });

  it('defaults to local-only mode', () => {
    expect(DEFAULT_SETTINGS.cloudSyncEnabled).toBe(false);
  });
});

describe('sanitizeProfile', () => {
  it('keeps valid fields and drops invalid optional ones', () => {
    expect(sanitizeProfile({ displayName: 'Ana', weightKg: -3, age: 30, fitnessLevel: 'elite' })).toEqual({
      displayName: 'Ana',
      age: 30,
    });
  });

  it('falls back to the default name', () => {
    expect(sanitizeProfile({ displayName: '' })).toEqual(DEFAULT_PROFILE);
    expect(sanitizeProfile(null)).toEqual(DEFAULT_PROFILE);
  });
});

describe('weeklyGoalProgress', () => {
  it('reports ratio, remaining and achievement', () => {
    expect(weeklyGoalProgress(0, 4)).toEqual({ ratio: 0, remaining: 4, achieved: false });
    expect(weeklyGoalProgress(3, 4)).toEqual({ ratio: 0.75, remaining: 1, achieved: false });
    expect(weeklyGoalProgress(6, 4)).toEqual({ ratio: 1, remaining: 0, achieved: true });
  });
});
