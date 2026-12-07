import { create } from 'zustand';

import { DEFAULT_PROFILE, profileSchema, type Profile } from '@/domain/models/profile';

type ProfileState = {
  profile: Profile;
  /** Validates with Zod; returns the error messages instead of throwing. */
  update: (patch: Partial<Profile>) => { ok: true } | { ok: false; errors: string[] };
};

export const useProfileStore = create<ProfileState>((set, get) => ({
  profile: DEFAULT_PROFILE,
  update: (patch) => {
    const parsed = profileSchema.safeParse({ ...get().profile, ...patch });
    if (!parsed.success) {
      return { ok: false, errors: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) };
    }
    set({ profile: parsed.data });
    return { ok: true };
  },
}));
