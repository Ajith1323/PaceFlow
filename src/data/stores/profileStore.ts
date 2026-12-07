import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kvStorage } from '@/data/storage/kvStorage';
import { DEFAULT_PROFILE, profileSchema, sanitizeProfile, type Profile } from '@/domain/models/profile';

type ProfileState = {
  profile: Profile;
  /** Replaces the profile after validating it. Returns errors instead of throwing. */
  save: (profile: Profile) => { ok: true } | { ok: false; errors: string[] };
  reset: () => void;
};

export const PROFILE_STORAGE_KEY = 'paceflow.profile';

/** The user's profile, persisted on-device. Only a display name is required. */
export const useProfileStore = create<ProfileState>()(
  persist(
    (set) => ({
      profile: DEFAULT_PROFILE,
      save: (profile) => {
        const parsed = profileSchema.safeParse(profile);
        if (!parsed.success) {
          return { ok: false, errors: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) };
        }
        set({ profile: parsed.data });
        return { ok: true };
      },
      reset: () => set({ profile: { ...DEFAULT_PROFILE } }),
    }),
    {
      name: PROFILE_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => kvStorage),
      partialize: (s) => ({ profile: s.profile }),
      merge: (persisted, current) => ({
        ...current,
        profile: sanitizeProfile((persisted as { profile?: unknown } | undefined)?.profile),
      }),
    },
  ),
);
