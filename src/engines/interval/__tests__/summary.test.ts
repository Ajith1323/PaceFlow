import { stepDuration } from '@/domain/calculations/durationSteps';
import { activitySchema } from '@/domain/models/activity';
import { newCustomTemplate, PRESET_DEFAULTS } from '@/domain/models/workoutTemplate';

import { finish, initialEngineState, settle, skip, start } from '../engine';
import { buildIntervalActivity, summarizeWorkout } from '../summary';
import { buildTimeline } from '../timeline';

const T0 = 1_800_000_000_000;
const MIN = 60_000;

describe('buildIntervalActivity', () => {
  const template = PRESET_DEFAULTS.easy; // 34 min
  const timeline = buildTimeline(template);

  it('records a completed workout with its interval details', () => {
    const engine = settle(start(initialEngineState(), T0), timeline, T0 + 40 * MIN);
    const a = buildIntervalActivity({ id: 'a1', template, timeline, engine, now: T0 + 40 * MIN, weightKg: 70, notes: '  Strong finish ' });
    expect(activitySchema.safeParse(a).success).toBe(true);
    expect(a).toMatchObject({
      type: 'outdoor_run',
      title: 'Easy',
      startedAt: T0,
      endedAt: T0 + 34 * MIN,
      durationSec: 34 * 60,
      workoutTemplateId: 'preset-easy',
      notes: 'Strong finish',
      intervals: { roundsCompleted: 8, totalRounds: 8, workSec: 120, restSec: 60, endedEarly: false, intensity: 'moderate' },
    });
    expect(a.caloriesKcal).toBeGreaterThan(200);
  });

  it('records an early finish and only counts time actually done', () => {
    let engine = start(initialEngineState(), T0);
    engine = skip(engine, timeline, T0 + 1 * MIN); // skip 4 min of warm-up
    engine = finish(engine, timeline, T0 + 4 * MIN, 'ended'); // 3 min into round 1... (2 min run + 1 min walk)
    const s = summarizeWorkout({ template, timeline, engine, now: T0 + 99 * MIN, weightKg: 70 });
    expect(s.durationSec).toBe(4 * 60);
    expect(s.endedEarly).toBe(true);
    expect(s.roundsCompleted).toBe(1);
    expect(s.msByKind).toEqual({ warmup: 1 * MIN, work: 2 * MIN, rest: 1 * MIN, cooldown: 0 });
    const a = buildIntervalActivity({ id: 'a2', template, timeline, engine, now: T0 + 99 * MIN });
    expect(a.intervals?.endedEarly).toBe(true);
    expect(a.notes).toBeUndefined();
    expect(a.endedAt).toBe(T0 + 4 * MIN);
  });

  it('handles a workout ended before it started', () => {
    const t = newCustomTemplate('c1', T0);
    const tl = buildTimeline(t);
    const engine = finish(start(initialEngineState(), T0, 3000), tl, T0 + 1000, 'ended');
    const a = buildIntervalActivity({ id: 'a3', template: t, timeline: tl, engine, now: T0 + 1000 });
    expect(a.durationSec).toBe(0);
    expect(a.endedAt).toBeGreaterThanOrEqual(a.startedAt);
    expect(activitySchema.safeParse(a).success).toBe(true);
  });
});

describe('stepDuration', () => {
  it('steps up through a tidy grid', () => {
    const seq = [0];
    while (seq.at(-1)! < 1500) seq.push(stepDuration(seq.at(-1)!, 1));
    expect(seq.slice(0, 4)).toEqual([0, 5, 10, 15]);
    expect(seq).toContain(60);
    expect(seq).toContain(75);
    expect(seq).toContain(300);
    expect(seq).toContain(330);
    expect(seq).toContain(1200);
    expect(seq).toContain(1260);
  });

  it('steps down symmetrically and never below zero', () => {
    expect(stepDuration(60, -1)).toBe(55);
    expect(stepDuration(75, -1)).toBe(60);
    expect(stepDuration(300, -1)).toBe(285);
    expect(stepDuration(1260, -1)).toBe(1200);
    expect(stepDuration(5, -1)).toBe(0);
    expect(stepDuration(0, -1)).toBe(0);
  });

  it('snaps odd values to the grid', () => {
    expect(stepDuration(62, 1)).toBe(75);
    expect(stepDuration(62, -1)).toBe(60);
  });
});
