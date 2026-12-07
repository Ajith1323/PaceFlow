import Storage from 'expo-sqlite/kv-store';
import type { StateStorage } from 'zustand/middleware';

/**
 * Synchronous key-value storage backed by SQLite (expo-sqlite/kv-store).
 * Being synchronous, persisted stores hydrate before the first render, so the
 * saved theme and units apply immediately with no flash of defaults.
 * If storage fails (e.g. disk full), the app keeps working in memory.
 */
const memory = new Map<string, string>();

function warn(op: string, e: unknown) {
  if (__DEV__) console.warn(`[PaceFlow] kvStorage.${op} failed; using memory`, e);
}

export const kvStorage: StateStorage = {
  getItem: (key) => {
    try {
      return Storage.getItemSync(key);
    } catch (e) {
      warn('getItem', e);
      return memory.get(key) ?? null;
    }
  },
  setItem: (key, value) => {
    try {
      Storage.setItemSync(key, value);
    } catch (e) {
      warn('setItem', e);
      memory.set(key, value);
    }
  },
  removeItem: (key) => {
    try {
      Storage.removeItemSync(key);
    } catch (e) {
      warn('removeItem', e);
      memory.delete(key);
    }
  },
};
