/**
 * Timestamp-based stopwatch for GPS activities (same approach as the interval
 * engine: elapsed time is derived from wall-clock timestamps, never counted).
 * `runStartedAt` may be in the future during the pre-start countdown.
 */
export type Stopwatch = {
  status: 'running' | 'paused' | 'finished';
  runStartedAt?: number;
  accumulatedMs: number;
  startedAt: number;
  finishedAt?: number;
};

export const startStopwatch = (now: number, countdownMs = 0): Stopwatch => {
  const begin = now + Math.max(0, countdownMs);
  return { status: 'running', runStartedAt: begin, accumulatedMs: 0, startedAt: begin };
};

export function stopwatchElapsed(s: Stopwatch, now: number): number {
  if (s.status === 'running' && s.runStartedAt !== undefined) return s.accumulatedMs + Math.max(0, now - s.runStartedAt);
  return s.accumulatedMs;
}

/** True while the pre-start countdown is still running. */
export const inCountdown = (s: Stopwatch, now: number) =>
  s.status === 'running' && s.runStartedAt !== undefined && s.runStartedAt > now;

export function pauseStopwatch(s: Stopwatch, now: number): Stopwatch {
  if (s.status !== 'running') return s;
  return { ...s, status: 'paused', accumulatedMs: stopwatchElapsed(s, now), runStartedAt: undefined };
}

export function resumeStopwatch(s: Stopwatch, now: number): Stopwatch {
  if (s.status !== 'paused') return s;
  return { ...s, status: 'running', runStartedAt: now, startedAt: Math.min(s.startedAt, now) };
}

/** Skips the remaining countdown. */
export function startNow(s: Stopwatch, now: number): Stopwatch {
  if (!inCountdown(s, now)) return s;
  return { ...s, runStartedAt: now, startedAt: now };
}

export function finishStopwatch(s: Stopwatch, now: number): Stopwatch {
  if (s.status === 'finished') return s;
  return { ...s, status: 'finished', accumulatedMs: stopwatchElapsed(s, now), runStartedAt: undefined, finishedAt: now };
}
