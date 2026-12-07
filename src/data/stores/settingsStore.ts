import { create } from 'zustand';

import type { AppSettings } from '@/domain/models/settings';
import { DEFAULT_SETTINGS } from '@/domain/models/settings';

/**
 * App-wide settings. Phase 1 keeps them in memory; Phase 6 persists them to the
 * SQLite `app_settings` table through a repository, without changing this API.
 */
type SettingsState = {
  settings: AppSettings;
  update: (patch: Partial<AppSettings>) => void;
  reset: () => void;
};

export const useSettingsStore = create<SettingsState>((set) => ({
  settings: DEFAULT_SETTINGS,
  update: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
  reset: () => set({ settings: DEFAULT_SETTINGS }),
}));
