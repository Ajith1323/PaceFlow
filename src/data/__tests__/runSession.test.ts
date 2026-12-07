/**
 * GPS activity session: recording rules (countdown, pauses), throttled
 * persistence and recovery after an app restart.
 */
const mockDisk = new Map<string, string>();
const mockWrites: string[] = [];

jest.mock('@/data/storage/kvStorage', () => ({
  kvStorage: {
    getItem: (k: string) => mockDisk.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mockWrites.push(k);
      mockDisk.set(k, v);
    },
    removeItem: (k: string) => void mockDisk.delete(k),
  },
}));

import { createThrottledStorage } from '@/data/storage/throttledStorage';
import { EARTH_RADIUS_M } from '@/domain/calculations/geo';
import { segmentsOf } from '@/engines/gps/route';
import type { RawFix } from '@/engines/gps/track';

const T0 = 1_800_000_000_000;
const mPerDeg = (EARTH_RADIUS_M * Math.PI) / 180;
const fix = (northM: number, tSec: number): RawFix => ({
  latitude: 51.5 + northM / mPerDeg,
  longitude: -0.12,
  accuracy: 5,
  altitude: null,
  speed: 3,
  timestamp: T0 + tSec * 1000,
});

type Mod = typeof import('@/data/stores/runSessionStore');
function coldStart(): Mod {
  let m!: Mod;
  jest.isolateModules(() => {
    m = require('@/data/stores/runSessionStore');
  });
  return m;
}

beforeEach(() => {
  mockDisk.clear();
  mockWrites.length = 0;
  jest.useRealTimers();
});

describe('run session recording', () => {
  it('ignores readings during the countdown and while paused', () => {
    const { useRunSessionStore: store } = coldStart();
    store.getState().begin({ type: 'outdoor_run', now: T0, countdownMs: 3000, autoPause: false });
    store.getState().addFixes([fix(0, 1), fix(3, 2)]); // countdown
    expect(store.getState().session!.track.points).toHaveLength(0);

    store.getState().addFixes([fix(0, 3), fix(3, 4), fix(6, 5)]);
    expect(store.getState().session!.track.points).toHaveLength(3);

    store.getState().pause(T0 + 6000);
    store.getState().addFixes([fix(50, 10)]);
    expect(store.getState().session!.track.points).toHaveLength(3);

    store.getState().resume(T0 + 20_000);
    store.getState().addFixes([fix(100, 21), fix(103, 22)]);
    const s = store.getState().session!;
    expect(s.track.points).toHaveLength(5);
    expect(s.track.distanceM).toBeCloseTo(9, 0); // 6 m before pause + 3 m after; the gap isn't counted
    expect(segmentsOf(s.track.points)).toHaveLength(2);
    expect(s.lastSpeed).toBe(3);
  });

  it('stops recording once finished', () => {
    const { useRunSessionStore: store } = coldStart();
    store.getState().begin({ type: 'walk', now: T0, countdownMs: 0, autoPause: true });
    store.getState().addFixes([fix(0, 1)]);
    store.getState().finish(T0 + 5000);
    store.getState().addFixes([fix(10, 6)]);
    expect(store.getState().session!.track.points).toHaveLength(1);
    expect(store.getState().session!.clock.status).toBe('finished');
  });

  it('survives an app restart mid-run', () => {
    const first = coldStart();
    first.useRunSessionStore.getState().begin({ type: 'cycling', now: T0, countdownMs: 0, autoPause: false, intervalTemplateId: 'preset-easy' });
    first.useRunSessionStore.getState().addFixes([fix(0, 1), fix(10, 2), fix(20, 3)]);
    first.flushRunSession();

    const second = coldStart().useRunSessionStore.getState().session!;
    expect(second.type).toBe('cycling');
    expect(second.track.points).toHaveLength(3);
    expect(second.track.distanceM).toBeCloseTo(20, 0);
    expect(second.intervalTemplateId).toBe('preset-easy');
  });

  it('drops a corrupted stored run instead of crashing', () => {
    const { RUN_STORAGE_KEY, restoreRunSession } = coldStart();
    mockDisk.set(RUN_STORAGE_KEY, JSON.stringify({ state: { session: { id: 'r', type: 'swim' } }, version: 1 }));
    expect(coldStart().useRunSessionStore.getState().session).toBeNull();
    expect(restoreRunSession({ id: 'x', type: 'outdoor_run', track: { points: 'nope' } })).toBeNull();
  });

  it('clear removes the run from storage', () => {
    const first = coldStart();
    first.useRunSessionStore.getState().begin({ type: 'outdoor_run', now: T0, countdownMs: 0, autoPause: false });
    first.useRunSessionStore.getState().clear();
    expect(coldStart().useRunSessionStore.getState().session).toBeNull();
  });
});

describe('createThrottledStorage', () => {
  it('writes at most once per interval, always keeping the latest value', () => {
    jest.useFakeTimers();
    const writes: [string, string][] = [];
    const base = { getItem: () => null, setItem: (k: string, v: string) => void writes.push([k, v]), removeItem: () => undefined };
    const { storage, flush } = createThrottledStorage(base, 10_000);

    storage.setItem('k', '1'); // first write goes straight through
    storage.setItem('k', '2');
    storage.setItem('k', '3');
    expect(writes).toEqual([['k', '1']]);
    expect(storage.getItem('k')).toBe('3'); // reads see pending data

    jest.advanceTimersByTime(10_000);
    expect(writes).toEqual([['k', '1'], ['k', '3']]);

    storage.setItem('k', '4');
    flush();
    expect(writes.at(-1)).toEqual(['k', '4']);
    jest.advanceTimersByTime(20_000);
    expect(writes).toHaveLength(3);
  });
});
