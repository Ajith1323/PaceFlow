import type { WorkoutTemplate } from '@/domain/models/workoutTemplate';

export type SegmentKind = 'warmup' | 'work' | 'rest' | 'cooldown';

export type Segment = {
  index: number;
  kind: SegmentKind;
  label: string;
  /** Round number (1-based) for work and rest segments. */
  round?: number;
  /** Offsets from the start of the workout, in ms. */
  startMs: number;
  endMs: number;
  durationMs: number;
};

export type Timeline = {
  segments: Segment[];
  totalMs: number;
  totalRounds: number;
};

type TimelineInput = Pick<
  WorkoutTemplate,
  'exerciseName' | 'restName' | 'workSec' | 'restSec' | 'rounds' | 'warmupSec' | 'cooldownSec'
>;

/**
 * Expands a template into an ordered list of segments. Zero-length segments are
 * omitted. Rest follows every round, including the last, so
 * 5 min warm-up + 8 × (2 min + 1 min) + 5 min cool-down = 34 min.
 */
export function buildTimeline(t: TimelineInput): Timeline {
  const parts: Omit<Segment, 'index' | 'startMs' | 'endMs'>[] = [];
  const push = (kind: SegmentKind, label: string, sec: number, round?: number) => {
    if (sec > 0) parts.push({ kind, label, durationMs: Math.round(sec * 1000), round });
  };

  push('warmup', 'Warm-up', t.warmupSec);
  for (let r = 1; r <= t.rounds; r++) {
    push('work', t.exerciseName, t.workSec, r);
    push('rest', t.restName, t.restSec, r);
  }
  push('cooldown', 'Cool-down', t.cooldownSec);

  let offset = 0;
  const segments = parts.map((p, index) => {
    const seg: Segment = { ...p, index, startMs: offset, endMs: offset + p.durationMs };
    offset = seg.endMs;
    return seg;
  });

  return { segments, totalMs: offset, totalRounds: t.rounds };
}

/** Index of the segment playing at `positionMs`; the last segment once finished. */
export function segmentIndexAt(timeline: Timeline, positionMs: number): number {
  const { segments } = timeline;
  if (segments.length === 0) return -1;
  // Linear scan is fine: workouts have at most ~100 segments.
  for (const s of segments) {
    if (positionMs < s.endMs) return s.index;
  }
  return segments.length - 1;
}

export type Range = readonly [number, number];

/**
 * Time actually spent in each kind of segment, given the timeline ranges that were
 * skipped. Used for calorie estimates and the workout summary.
 */
export function timeByKind(
  timeline: Timeline,
  positionMs: number,
  skipped: readonly Range[],
): Record<SegmentKind, number> {
  const out: Record<SegmentKind, number> = { warmup: 0, work: 0, rest: 0, cooldown: 0 };
  const end = Math.min(positionMs, timeline.totalMs);
  for (const s of timeline.segments) {
    const from = s.startMs;
    const to = Math.min(s.endMs, end);
    if (to <= from) continue;
    let covered = to - from;
    for (const [a, b] of skipped) {
      covered -= Math.max(0, Math.min(b, to) - Math.max(a, from));
    }
    out[s.kind] += Math.max(0, covered);
  }
  return out;
}
