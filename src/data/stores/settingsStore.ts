import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kvStorage } from '@/data/storage/kvStorage';
import { DEFAULT_SETTINGS, sanitizeSettings, type AppSettings } from '@/domain/models/settings';

type SettingsState = {
  settings: AppSettings;
  /** Applies a partial update; invalid values are rejected field by field. */
  update: (patch: Partial<AppSettings>) => void;
  reset: () => void;
};

export const SETTINGS_STORAGE_KEY = 'paceflow.settings';

/** App-wide settings, persisted on-device and validated on every read and write. */
export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      settings: DEFAULT_SETTINGS,
      update: (patch) => set((s) => ({ settings: sanitizeSettings({ ...s.settings, ...patch }) })),
      reset: () => set({ settings: { ...DEFAULT_SETTINGS } }),
    }),
    {
      name: SETTINGS_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => kvStorage),
      partialize: (s) => ({ settings: s.settings }),
      // Stored data is untrusted (older versions, manual edits): rebuild it safely.
      merge: (persisted, current) => ({
        ...current,
        settings: sanitizeSettings((persisted as { settings?: unknown } | undefined)?.settings),
      }),
    },
  ),
);
