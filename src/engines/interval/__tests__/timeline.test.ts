import { PRESET_DEFAULTS } from '@/domain/models/workoutTemplate';

import { buildTimeline, segmentIndexAt, timeByKind } from '../timeline';

const MIN = 60_000;
const example = {
  exerciseName: 'Run',
  restName: 'Walk',
  warmupSec: 300,
  workSec: 120,
  restSec: 60,
  rounds: 8,
  cooldownSec: 300,
};

describe('buildTimeline', () => {
  it('matches the spec example: 5 + 8 × (2 + 1) + 5 = 34 minutes', () => {
    const t = buildTimeline(example);
    expect(t.totalMs).toBe(34 * MIN);
    expect(t.totalRounds).toBe(8);
    expect(t.segments).toHaveLength(1 + 8 * 2 + 1);
    expect(t.segments.map((s) => s.kind).slice(0, 4)).toEqual(['warmup', 'work', 'rest', 'work']);
    expect(t.segments.at(-1)?.kind).toBe('cooldown');
  });

  it('chains segments without gaps and numbers rounds', () => {
    const t = buildTimeline(example);
    t.segments.forEach((s, i) => {
      expect(s.index).toBe(i);
      expect(s.endMs - s.startMs).toBe(s.durationMs);
      if (i > 0) expect(s.startMs).toBe(t.segments[i - 1]!.endMs);
    });
    expect(t.segments[1]).toMatchObject({ kind: 'work', label: 'Run', round: 1 });
    expect(t.segments[16]).toMatchObject({ kind: 'rest', label: 'Walk', round: 8 });
  });

  it('omits zero-length warm-up, rest and cool-down', () => {
    const t = buildTimeline({ ...example, warmupSec: 0, restSec: 0, cooldownSec: 0, rounds: 3 });
    expect(t.segments.map((s) => s.kind)).toEqual(['work', 'work', 'work']);
    expect(t.totalMs).toBe(6 * MIN);
  });

  it('gives each preset the documented work/rest pattern', () => {
    const pattern = (k: keyof typeof PRESET_DEFAULTS) => [PRESET_DEFAULTS[k].workSec, PRESET_DEFAULTS[k].restSec];
    expect(pattern('beginner')).toEqual([60, 120]);
    expect(pattern('easy')).toEqual([120, 60]);
    expect(pattern('intermediate')).toEqual([180, 60]);
    expect(pattern('advanced')).toEqual([300, 60]);
    expect(buildTimeline(PRESET_DEFAULTS.easy).totalMs).toBe(34 * MIN);
  });
});

describe('segmentIndexAt', () => {
  const t = buildTimeline(example);
  it('finds the active segment, treating boundaries as the start of the next', () => {
    expect(segmentIndexAt(t, 0)).toBe(0);
    expect(segmentIndexAt(t, 5 * MIN - 1)).toBe(0);
    expect(segmentIndexAt(t, 5 * MIN)).toBe(1);
    expect(segmentIndexAt(t, 7 * MIN)).toBe(2);
  });
  it('returns the last segment at or past the end', () => {
    expect(segmentIndexAt(t, t.totalMs)).toBe(t.segments.length - 1);
    expect(segmentIndexAt(t, t.totalMs + 10_000)).toBe(t.segments.length - 1);
  });
});

describe('timeByKind', () => {
  const t = buildTimeline(example);
  it('splits covered time by segment kind', () => {
    // Warm-up (5) + round 1 work (2) + 30 s of rest.
    const r = timeByKind(t, 7.5 * MIN, []);
    expect(r).toEqual({ warmup: 5 * MIN, work: 2 * MIN, rest: 0.5 * MIN, cooldown: 0 });
  });
  it('excludes skipped ranges', () => {
    // Skipped the last 4 minutes of warm-up.
    const r = timeByKind(t, 7 * MIN, [[1 * MIN, 5 * MIN]]);
    expect(r.warmup).toBe(1 * MIN);
    expect(r.work).toBe(2 * MIN);
  });
});
