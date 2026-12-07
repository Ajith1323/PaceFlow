import type { Segment, Timeline } from './timeline';

export type Cue =
  | { type: 'segmentStart'; segment: Segment }
  | { type: 'countdown'; secondsLeft: 1 | 2 | 3; segment: Segment }
  | { type: 'halfway'; segment: Segment }
  | { type: 'finished' };

/** Only segments at least this long get a 3-2-1 countdown or halfway cue. */
const COUNTDOWN_MIN_MS = 8_000;
const HALFWAY_MIN_MS = 120_000;

/**
 * Cues whose moment falls in the half-open window (fromMs, toMs] of timeline
 * position. Called on every tick with the previous and current position, so each
 * cue fires exactly once regardless of tick timing.
 */
export function cuesBetween(timeline: Timeline, fromMs: number, toMs: number): Cue[] {
  if (toMs <= fromMs) return [];
  const cues: { at: number; cue: Cue }[] = [];
  const inWindow = (t: number) => t > fromMs && t <= toMs;

  for (const seg of timeline.segments) {
    if (seg.index > 0 && inWindow(seg.startMs)) cues.push({ at: seg.startMs, cue: { type: 'segmentStart', segment: seg } });

    if (seg.durationMs >= HALFWAY_MIN_MS && seg.kind === 'work') {
      const mid = seg.startMs + seg.durationMs / 2;
      if (inWindow(mid)) cues.push({ at: mid, cue: { type: 'halfway', segment: seg } });
    }

    if (seg.durationMs >= COUNTDOWN_MIN_MS) {
      for (const n of [3, 2, 1] as const) {
        const t = seg.endMs - n * 1000;
        if (inWindow(t)) cues.push({ at: t, cue: { type: 'countdown', secondsLeft: n, segment: seg } });
      }
    }
  }

  if (inWindow(timeline.totalMs)) cues.push({ at: timeline.totalMs, cue: { type: 'finished' } });

  return cues.sort((a, b) => a.at - b.at).map((c) => c.cue);
}

/**
 * After a long gap (app returning from background), announcing every missed cue
 * would be noise. Keep only what is still relevant: the latest segment start (or
 * the finish), and drop countdowns and halfway marks that are stale.
 */
export function collapseStaleCues(cues: Cue[], gapMs: number, staleAfterMs = 1500): Cue[] {
  if (gapMs <= staleAfterMs) return cues;
  const finished = cues.find((c) => c.type === 'finished');
  if (finished) return [finished];
  const lastStart = [...cues].reverse().find((c) => c.type === 'segmentStart');
  return lastStart ? [lastStart] : [];
}
