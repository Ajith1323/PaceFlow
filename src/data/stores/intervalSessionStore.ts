import { z } from 'zod';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kvStorage } from '@/data/storage/kvStorage';
import { sanitizeTemplate, type WorkoutTemplate } from '@/domain/models/workoutTemplate';
import {
  finish,
  initialEngineState,
  pause,
  resume,
  settle,
  skip,
  start,
  type EngineState,
  type FinishReason,
} from '@/engines/interval/engine';
import { buildTimeline, type Timeline } from '@/engines/interval/timeline';
import { createId } from '@/lib/id';

/**
 * The interval workout in progress. Persisted on every state change (not on
 * ticks), so a workout survives the app being backgrounded, killed by the OS or
 * restarted: timing is timestamp-based, so it resumes exactly where it should be.
 */
export type IntervalSession = {
  id: string;
  /** Snapshot of the template at start, so later edits don't affect this run. */
  template: WorkoutTemplate;
  timeline: Timeline;
  engine: EngineState;
  /** True when running inside a GPS activity: the run screen shows it and saves it. */
  linkedToRun: boolean;
};

type SessionState = {
  session: IntervalSession | null;
  begin: (template: WorkoutTemplate, now: number, countdownMs: number, linkedToRun?: boolean) => IntervalSession;
  pause: (now: number) => void;
  resume: (now: number) => void;
  skip: (now: number) => void;
  end: (now: number, reason: FinishReason) => void;
  /** Applies time-based completion; call on ticks and when the app returns to the foreground. */
  settle: (now: number) => void;
  /** Clears the session after it has been saved or discarded. */
  clear: () => void;
};

export const SESSION_STORAGE_KEY = 'paceflow.intervalSession';

const ms = z.number().finite().nonnegative();
const engineSchema = z.object({
  status: z.enum(['ready', 'running', 'paused', 'finished']),
  runStartedAt: ms.optional(),
  accumulatedMs: ms,
  skipped: z.array(z.tuple([ms, ms])),
  startedAt: ms.optional(),
  finishedAt: ms.optional(),
  finishReason: z.enum(['completed', 'ended']).optional(),
  finalElapsedMs: ms.optional(),
  finalPositionMs: ms.optional(),
});

/** Restores a stored session, or null if it can't be trusted. */
export function restoreSession(input: unknown): IntervalSession | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as Record<string, unknown>;
  const template = sanitizeTemplate(raw.template);
  const engine = engineSchema.safeParse(raw.engine);
  if (!template || typeof raw.id !== 'string' || !engine.success) return null;
  // Rebuild the timeline from the template rather than trusting stored offsets.
  return {
    id: raw.id,
    template,
    timeline: buildTimeline(template),
    engine: engine.data,
    linkedToRun: raw.linkedToRun === true,
  };
}

export const useIntervalSessionStore = create<SessionState>()(
  persist(
    (set, get) => {
      const update = (fn: (s: IntervalSession) => EngineState) => {
        const s = get().session;
        if (!s) return;
        const engine = fn(s);
        if (engine !== s.engine) set({ session: { ...s, engine } });
      };
      return {
        session: null,
        begin: (template, now, countdownMs, linkedToRun = false) => {
          const timeline = buildTimeline(template);
          const session: IntervalSession = {
            id: createId('ses_'),
            template,
            timeline,
            engine: start(initialEngineState(), now, countdownMs),
            linkedToRun,
          };
          set({ session });
          return session;
        },
        pause: (now) => update((s) => pause(s.engine, now)),
        resume: (now) => update((s) => resume(s.engine, now)),
        skip: (now) => update((s) => skip(s.engine, s.timeline, now)),
        end: (now, reason) => update((s) => finish(s.engine, s.timeline, now, reason)),
        settle: (now) => update((s) => settle(s.engine, s.timeline, now)),
        clear: () => set({ session: null }),
      };
    },
    {
      name: SESSION_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => kvStorage),
      partialize: (s) => ({ session: s.session }),
      merge: (persisted, current) => ({
        ...current,
        session: restoreSession((persisted as { session?: unknown } | undefined)?.session),
      }),
    },
  ),
);
