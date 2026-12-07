import type { StateStorage } from 'zustand/middleware';

/** Web preview: browser localStorage (SQLite on web needs extra hosting headers). */
const memory = new Map<string, string>();
const ls = typeof globalThis.localStorage !== 'undefined' ? globalThis.localStorage : undefined;

export const kvStorage: StateStorage = {
  getItem: (key) => (ls ? ls.getItem(key) : (memory.get(key) ?? null)),
  setItem: (key, value) => (ls ? ls.setItem(key, value) : void memory.set(key, value)),
  removeItem: (key) => (ls ? ls.removeItem(key) : void memory.delete(key)),
};
