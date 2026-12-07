import { create } from 'zustand';

import { activityRepository, routeRepository } from '@/data/repositories';
import type { Activity } from '@/domain/models/activity';

type Status = 'idle' | 'loading' | 'ready' | 'error';

type ActivityState = {
  activities: Activity[];
  status: Status;
  error?: string;
  load: () => Promise<void>;
  add: (activity: Activity) => Promise<void>;
  remove: (id: string) => Promise<void>;
  clearAll: () => Promise<void>;
};

const message = (e: unknown) => (e instanceof Error ? e.message : 'Unknown error');

/** Read model for screens. All writes go through the repository, then refresh state. */
export const useActivityStore = create<ActivityState>((set, get) => ({
  activities: [],
  status: 'idle',

  load: async () => {
    set({ status: 'loading', error: undefined });
    try {
      set({ activities: await activityRepository.list(), status: 'ready' });
    } catch (e) {
      set({ status: 'error', error: message(e) });
    }
  },

  add: async (activity) => {
    await activityRepository.save(activity);
    await get().load();
  },

  remove: async (id) => {
    await activityRepository.remove(id);
    await routeRepository.remove(id);
    await get().load();
  },

  clearAll: async () => {
    await activityRepository.removeAll();
    await routeRepository.removeAll();
    await get().load();
  },
}));
