import type { StateStorage } from 'zustand/middleware';

/**
 * Wraps a storage so writes for each key happen at most once per `intervalMs`,
 * always keeping the latest value. Used for the live GPS session, which changes
 * every second: persisting a growing route on every fix would waste battery.
 * Call `flush()` on important moments (pause, finish, app backgrounded).
 */
export function createThrottledStorage(base: StateStorage, intervalMs: number) {
  const pending = new Map<string, string>();
  const lastWrite = new Map<string, number>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();

  const write = (key: string) => {
    const value = pending.get(key);
    timers.delete(key);
    if (value === undefined) return;
    pending.delete(key);
    lastWrite.set(key, Date.now());
    void base.setItem(key, value);
  };

  const storage: StateStorage = {
    getItem: (key) => pending.get(key) ?? base.getItem(key),
    setItem: (key, value) => {
      pending.set(key, value);
      const since = Date.now() - (lastWrite.get(key) ?? 0);
      if (since >= intervalMs) return write(key);
      if (!timers.has(key)) timers.set(key, setTimeout(() => write(key), intervalMs - since));
    },
    removeItem: (key) => {
      pending.delete(key);
      const t = timers.get(key);
      if (t) clearTimeout(t);
      timers.delete(key);
      void base.removeItem(key);
    },
  };

  const flush = () => {
    for (const [key, t] of timers) {
      clearTimeout(t);
      timers.delete(key);
    }
    for (const key of [...pending.keys()]) write(key);
  };

  return { storage, flush };
}
