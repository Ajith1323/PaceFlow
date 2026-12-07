import { segmentIndexAt, type Range, type Segment, type Timeline } from './timeline';

/**
 * Interval engine: a pure, timestamp-based state machine.
 *
 * Nothing here counts ticks. Elapsed time is always derived from wall-clock
 * timestamps, so the timer stays exact when the JS thread is throttled, the app
 * is backgrounded, the screen is locked or the app is restarted mid-workout:
 * the next snapshot simply reflects the real time that has passed.
 *
 * Two clocks are tracked:
 * - elapsed: real active time (excludes pauses), saved as the workout duration;
 * - position: where we are in the timeline (elapsed + time skipped).
 */
export type EngineStatus = 'ready' | 'running' | 'paused' | 'finished';
export type FinishReason = 'completed' | 'ended';

export type EngineState = {
  status: EngineStatus;
  /**
   * Wall time the current running stretch began (or will begin, during the
   * pre-start countdown, when it is in the future).
   */
  runStartedAt?: number;
  /** Active time accumulated before `runStartedAt`. */
  accumulatedMs: number;
  /** Timeline ranges jumped over by skip. */
  skipped: Range[];
  /** Wall time the workout actually started (after any countdown). */
  startedAt?: number;
  finishedAt?: number;
  finishReason?: FinishReason;
  /** Elapsed/position frozen at finish. */
  finalElapsedMs?: number;
  finalPositionMs?: number;
};

export type Phase = 'ready' | 'countdown' | 'running' | 'paused' | 'finished';

export type Snapshot = {
  phase: Phase;
  /** Time left before the workout begins, in ms (phase "countdown"). */
  countdownMs: number;
  elapsedMs: number;
  positionMs: number;
  totalMs: number;
  /** Overall progress 0–1. */
  progress: number;
  segmentIndex: number;
  segment: Segment | undefined;
  nextSegment: Segment | undefined;
  segmentRemainingMs: number;
  /** Progress within the current segment, 0–1. */
  segmentProgress: number;
  roundsCompleted: number;
  totalRounds: number;
  remainingMs: number;
};

export const initialEngineState = (): EngineState => ({ status: 'ready', accumulatedMs: 0, skipped: [] });

const skippedTotal = (s: EngineState) => s.skipped.reduce((sum, [a, b]) => sum + (b - a), 0);

export function elapsedMs(s: EngineState, now: number): number {
  if (s.status === 'finished') return s.finalElapsedMs ?? s.accumulatedMs;
  if (s.status === 'running' && s.runStartedAt !== undefined) {
    return s.accumulatedMs + Math.max(0, now - s.runStartedAt);
  }
  return s.accumulatedMs;
}

export function positionMs(s: EngineState, timeline: Timeline, now: number): number {
  if (s.status === 'finished') return s.finalPositionMs ?? timeline.totalMs;
  return Math.min(timeline.totalMs, elapsedMs(s, now) + skippedTotal(s));
}

/** Starts the workout, optionally after a countdown of `countdownMs`. */
export function start(s: EngineState, now: number, countdownMs = 0): EngineState {
  if (s.status !== 'ready') return s;
  const begin = now + Math.max(0, countdownMs);
  return { ...s, status: 'running', runStartedAt: begin, startedAt: begin };
}

export function pause(s: EngineState, now: number): EngineState {
  if (s.status !== 'running') return s;
  return { ...s, status: 'paused', accumulatedMs: elapsedMs(s, now), runStartedAt: undefined };
}

export function resume(s: EngineState, now: number): EngineState {
  if (s.status !== 'paused') return s;
  // Resuming during the countdown starts immediately rather than restarting it.
  const startedAt = s.startedAt !== undefined && s.startedAt > now ? now : s.startedAt;
  return { ...s, status: 'running', runStartedAt: now, startedAt };
}

/** Ends the workout now, freezing its elapsed time and position. */
export function finish(s: EngineState, timeline: Timeline, now: number, reason: FinishReason): EngineState {
  if (s.status === 'finished') return s;
  if (s.status === 'ready') {
    return { ...s, status: 'finished', finishReason: reason, finishedAt: now, finalElapsedMs: 0, finalPositionMs: 0 };
  }
  return {
    ...s,
    status: 'finished',
    finishReason: reason,
    finishedAt: now,
    finalElapsedMs: elapsedMs(s, now),
    finalPositionMs: positionMs(s, timeline, now),
    runStartedAt: undefined,
  };
}

/** Jumps to the start of the next segment; skipping the last one completes the workout. */
export function skip(s: EngineState, timeline: Timeline, now: number): EngineState {
  if (s.status !== 'running' && s.status !== 'paused') return s;

  // During the pre-start countdown, "skip" means start right away.
  if (s.status === 'running' && s.runStartedAt !== undefined && s.runStartedAt > now) {
    return { ...s, runStartedAt: now, startedAt: now };
  }

  const pos = positionMs(s, timeline, now);
  const seg = timeline.segments[segmentIndexAt(timeline, pos)];
  if (!seg) return finish(s, timeline, now, 'completed');
  const next: EngineState = { ...s, skipped: [...s.skipped, [pos, seg.endMs] as const] };
  return seg.endMs >= timeline.totalMs ? finish(next, timeline, now, 'completed') : next;
}

/**
 * Applies time-based transitions: when a running workout has reached the end of
 * the timeline, it becomes finished, stamped at the exact moment it completed
 * (not when this happened to be called, which may be much later after a
 * background period).
 */
export function settle(s: EngineState, timeline: Timeline, now: number): EngineState {
  if (s.status !== 'running' || s.runStartedAt === undefined) return s;
  const remaining = timeline.totalMs - positionMs(s, timeline, now);
  if (remaining > 0) return s;
  const activeNeeded = timeline.totalMs - skippedTotal(s) - s.accumulatedMs;
  const completedAt = s.runStartedAt + Math.max(0, activeNeeded);
  return {
    ...s,
    status: 'finished',
    finishReason: 'completed',
    finishedAt: completedAt,
    finalElapsedMs: s.accumulatedMs + Math.max(0, activeNeeded),
    finalPositionMs: timeline.totalMs,
    runStartedAt: undefined,
  };
}

export function snapshot(s: EngineState, timeline: Timeline, now: number): Snapshot {
  const settled = settle(s, timeline, now);
  const pos = positionMs(settled, timeline, now);
  const elapsed = elapsedMs(settled, now);
  const index = segmentIndexAt(timeline, pos);
  const segment = timeline.segments[index];
  const finished = settled.status === 'finished';

  let phase: Phase = settled.status;
  let countdownMs = 0;
  if (settled.status === 'running' && settled.runStartedAt !== undefined && settled.runStartedAt > now) {
    phase = 'countdown';
    countdownMs = settled.runStartedAt - now;
  }

  const roundsCompleted = timeline.segments.filter((g) => g.kind === 'work' && g.endMs <= pos).length;

  return {
    phase,
    countdownMs,
    elapsedMs: elapsed,
    positionMs: pos,
    totalMs: timeline.totalMs,
    progress: timeline.totalMs > 0 ? pos / timeline.totalMs : 1,
    segmentIndex: index,
    segment,
    nextSegment: finished ? undefined : timeline.segments[index + 1],
    segmentRemainingMs: segment && !finished ? Math.max(0, segment.endMs - pos) : 0,
    segmentProgress: segment && segment.durationMs > 0 ? Math.min(1, (pos - segment.startMs) / segment.durationMs) : 1,
    roundsCompleted,
    totalRounds: timeline.totalRounds,
    remainingMs: Math.max(0, timeline.totalMs - pos),
  };
}
