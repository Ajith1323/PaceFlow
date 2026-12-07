import { z } from 'zod';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kvStorage } from '@/data/storage/kvStorage';
import { createThrottledStorage } from '@/data/storage/throttledStorage';
import type { GpsActivityType } from '@/engines/gps/runSummary';
import {
  finishStopwatch,
  inCountdown,
  pauseStopwatch,
  resumeStopwatch,
  startNow,
  startStopwatch,
  type Stopwatch,
} from '@/engines/gps/stopwatch';
import { addFix, initialTrack, openSegment, trackOptionsFor, type RawFix, type TrackState } from '@/engines/gps/track';
import { createId } from '@/lib/id';

/**
 * The GPS activity in progress. GPS readings arrive from the foreground watcher
 * or the background location task; both feed `addFixes`. Persisted (throttled to
 * one write per 10 s, flushed on pause/finish/background), so a run survives the
 * app being killed.
 */
export type RunSession = {
  id: string;
  type: GpsActivityType;
  clock: Stopwatch;
  track: TrackState;
  autoPause: boolean;
  /** Most recent device-reported speed (m/s), for the live speed display. */
  lastSpeed: number | null;
  /** Interval workout running alongside this activity, if any. */
  intervalTemplateId?: string;
  /** Number of voice split announcements already made. */
  announcedSplits: number;
  /** True once the user has been told the GPS signal was lost (reset when it returns). */
  signalLostAnnounced: boolean;
};

type BeginOptions = {
  type: GpsActivityType;
  now: number;
  countdownMs: number;
  autoPause: boolean;
  intervalTemplateId?: string;
};

export type TrackingMode = 'background' | 'foreground';

type RunState = {
  session: RunSession | null;
  /** How GPS is currently being delivered (not persisted). */
  tracking: { mode: TrackingMode | null; error?: string };
  setTracking: (t: RunState['tracking']) => void;
  begin: (o: BeginOptions) => RunSession;
  addFixes: (fixes: RawFix[]) => void;
  pause: (now: number) => void;
  resume: (now: number) => void;
  startNow: (now: number) => void;
  finish: (now: number) => void;
  setAnnounced: (patch: Partial<Pick<RunSession, 'announcedSplits' | 'signalLostAnnounced'>>) => void;
  clear: () => void;
};

export const RUN_STORAGE_KEY = 'paceflow.runSession';

const throttled = createThrottledStorage(kvStorage, 10_000);
/** Writes any pending run state immediately (call on pause, finish and when backgrounded). */
export const flushRunSession = throttled.flush;

const trackKind = (t: GpsActivityType) => (t === 'cycling' ? 'cycle' : t === 'walk' ? 'walk' : 'run');

const num = z.number().finite();
const sessionSchema = z.object({
  id: z.string().min(1),
  type: z.enum(['outdoor_run', 'walk', 'cycling']),
  clock: z.object({
    status: z.enum(['running', 'paused', 'finished']),
    runStartedAt: num.optional(),
    accumulatedMs: num.nonnegative(),
    startedAt: num,
    finishedAt: num.optional(),
  }),
  track: z.object({
    points: z.array(
      z.object({
        latitude: num.min(-90).max(90),
        longitude: num.min(-180).max(180),
        accuracy: num.nonnegative(),
        altitude: num.optional(),
        timestamp: num,
        segment: z.number().int().nonnegative(),
        distanceM: num.nonnegative(),
      }),
    ),
    distanceM: num.nonnegative(),
    movingMs: num.nonnegative(),
    segment: z.number().int().nonnegative(),
    segmentOpen: z.boolean(),
    lastFix: z.object({ timestamp: num, accuracy: num.nullable() }).optional(),
    rejected: z.object({ invalid: num, accuracy: num, stale: num, jitter: num, jump: num }),
    consecutiveJumps: num.nonnegative(),
  }),
  autoPause: z.boolean(),
  lastSpeed: num.nullable(),
  intervalTemplateId: z.string().optional(),
  announcedSplits: z.number().int().nonnegative(),
  signalLostAnnounced: z.boolean(),
});

/** Restores a stored run, or null if it can't be trusted. */
export function restoreRunSession(input: unknown): RunSession | null {
  const parsed = sessionSchema.safeParse(input);
  return parsed.success ? (parsed.data as RunSession) : null;
}

export const useRunSessionStore = create<RunState>()(
  persist(
    (set, get) => {
      const update = (fn: (s: RunSession) => Partial<RunSession> | null) => {
        const s = get().session;
        if (!s) return;
        const patch = fn(s);
        if (patch) set({ session: { ...s, ...patch } });
      };

      return {
        session: null,
        tracking: { mode: null },
        setTracking: (tracking) => set({ tracking }),

        begin: ({ type, now, countdownMs, autoPause, intervalTemplateId }) => {
          const session: RunSession = {
            id: createId('run_'),
            type,
            clock: startStopwatch(now, countdownMs),
            track: initialTrack(),
            autoPause,
            lastSpeed: null,
            intervalTemplateId,
            announcedSplits: 0,
            signalLostAnnounced: false,
          };
          set({ session });
          flushRunSession();
          return session;
        },

        addFixes: (fixes) =>
          update((s) => {
            // Only record while actually running (not paused, finished or counting down).
            if (s.clock.status !== 'running' || s.clock.runStartedAt === undefined) return null;
            const opts = trackOptionsFor(trackKind(s.type));
            let track = s.track;
            let lastSpeed = s.lastSpeed;
            for (const f of fixes) {
              if (f.timestamp < s.clock.runStartedAt) continue; // during the countdown
              track = addFix(track, f, opts).state;
              lastSpeed = f.speed;
            }
            return track === s.track ? null : { track, lastSpeed };
          }),

        pause: (now) => {
          update((s) => (s.clock.status === 'running' ? { clock: pauseStopwatch(s.clock, now), track: openSegment(s.track) } : null));
          flushRunSession();
        },

        resume: (now) => {
          update((s) => (s.clock.status === 'paused' ? { clock: resumeStopwatch(s.clock, now), track: openSegment(s.track) } : null));
          flushRunSession();
        },

        startNow: (now) => update((s) => (inCountdown(s.clock, now) ? { clock: startNow(s.clock, now) } : null)),

        finish: (now) => {
          update((s) => ({ clock: finishStopwatch(s.clock, now) }));
          flushRunSession();
        },

        setAnnounced: (patch) => update(() => patch),

        clear: () => {
          set({ session: null });
          flushRunSession();
        },
      };
    },
    {
      name: RUN_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => throttled.storage),
      partialize: (s) => ({ session: s.session }),
      merge: (persisted, current) => ({
        ...current,
        session: restoreRunSession((persisted as { session?: unknown } | undefined)?.session),
      }),
    },
  ),
);
