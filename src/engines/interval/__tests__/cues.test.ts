import { estimateIntervalCalories } from '@/domain/calculations/calories';

import { planBackgroundAlerts } from '../alertPlan';
import { segmentAnnouncement, spokenDuration, startAnnouncement } from '../announcements';
import { collapseStaleCues, cuesBetween, type Cue } from '../cues';
import { buildTimeline } from '../timeline';

const SEC = 1000;
const MIN = 60 * SEC;
const timeline = buildTimeline({
  exerciseName: 'Run',
  restName: 'Walk',
  warmupSec: 60,
  workSec: 180,
  restSec: 60,
  rounds: 2,
  cooldownSec: 0,
});
// Segments: warm-up 0–60 s, run 60–240 s, walk 240–300 s, run 300–480 s, walk 480–540 s.

const describeCue = (c: Cue) =>
  c.type === 'finished' ? 'finished' : c.type === 'countdown' ? `${c.secondsLeft}@${c.segment.index}` : `${c.type}@${c.segment.index}`;

describe('cuesBetween', () => {
  it('emits the 3-2-1 countdown and the next segment start, in order', () => {
    const cues = cuesBetween(timeline, 56 * SEC, 60 * SEC);
    expect(cues.map(describeCue)).toEqual(['3@0', '2@0', '1@0', 'segmentStart@1']);
  });

  it('fires each cue exactly once across consecutive windows', () => {
    const all: string[] = [];
    for (let t = 0; t < timeline.totalMs + 2 * SEC; t += 333) {
      all.push(...cuesBetween(timeline, t, t + 333).map(describeCue));
    }
    expect(all.filter((c) => c === 'segmentStart@1')).toHaveLength(1);
    expect(all.filter((c) => c === 'finished')).toHaveLength(1);
    expect(all.filter((c) => c.startsWith('3@'))).toHaveLength(timeline.segments.length);
  });

  it('adds a halfway cue only for long work segments', () => {
    const cues = cuesBetween(timeline, 149 * SEC, 151 * SEC).map(describeCue);
    expect(cues).toEqual(['halfway@1']);
    expect(cuesBetween(timeline, 0, 59 * SEC).some((c) => c.type === 'halfway')).toBe(false);
  });

  it('returns nothing for an empty or backwards window', () => {
    expect(cuesBetween(timeline, 10 * SEC, 10 * SEC)).toEqual([]);
    expect(cuesBetween(timeline, 20 * SEC, 10 * SEC)).toEqual([]);
  });
});

describe('collapseStaleCues', () => {
  it('keeps everything for normal tick gaps', () => {
    const cues = cuesBetween(timeline, 56 * SEC, 60 * SEC);
    expect(collapseStaleCues(cues, 300)).toEqual(cues);
  });

  it('keeps only the latest segment start after a background gap', () => {
    const cues = cuesBetween(timeline, 10 * SEC, 310 * SEC);
    const kept = collapseStaleCues(cues, 300 * SEC);
    expect(kept.map(describeCue)).toEqual(['segmentStart@3']);
  });

  it('prefers the finish cue when the workout ended in the background', () => {
    const cues = cuesBetween(timeline, 10 * SEC, timeline.totalMs + 5 * SEC);
    expect(collapseStaleCues(cues, 600 * SEC).map(describeCue)).toEqual(['finished']);
  });
});

describe('announcements', () => {
  it('speaks durations naturally', () => {
    expect(spokenDuration(45 * SEC)).toBe('45 seconds');
    expect(spokenDuration(1 * MIN)).toBe('1 minute');
    expect(spokenDuration(90 * SEC)).toBe('1 minute 30 seconds');
    expect(spokenDuration(61 * SEC)).toBe('1 minute 1 second');
  });

  it('announces segments with round information', () => {
    expect(segmentAnnouncement(timeline.segments[0]!, timeline)).toBe('Warm up. 1 minute.');
    expect(segmentAnnouncement(timeline.segments[1]!, timeline)).toBe('Run. 3 minutes. Round 1 of 2.');
    expect(segmentAnnouncement(timeline.segments[2]!, timeline)).toBe('Walk. 1 minute.');
    expect(segmentAnnouncement(timeline.segments[3]!, timeline)).toBe('Run. 3 minutes. Last round.');
    expect(startAnnouncement('Easy', timeline.segments[0], timeline)).toBe('Starting Easy. Warm up. 1 minute.');
  });
});

describe('planBackgroundAlerts', () => {
  const now = 1_800_000_000_000;
  it('schedules every upcoming segment change plus the finish at the right wall time', () => {
    const alerts = planBackgroundAlerts(timeline, 30 * SEC, now);
    expect(alerts).toHaveLength(timeline.segments.length - 1 + 1);
    expect(alerts[0]).toMatchObject({ at: now + 30 * SEC, title: 'Run · 3:00' });
    expect(alerts[0]!.body).toContain('Round 1 of 2');
    expect(alerts[1]).toMatchObject({ at: now + 210 * SEC, title: 'Walk · 1:00', body: 'Recover' });
    expect(alerts.at(-1)).toMatchObject({ at: now + timeline.totalMs - 30 * SEC, title: 'Workout complete' });
  });

  it('skips segments already reached and respects the limit', () => {
    expect(planBackgroundAlerts(timeline, 300 * SEC, now)).toHaveLength(2);
    expect(planBackgroundAlerts(timeline, 0, now, 2)).toHaveLength(2);
    expect(planBackgroundAlerts(timeline, timeline.totalMs, now)).toEqual([]);
  });
});

describe('estimateIntervalCalories', () => {
  it('weights time by segment MET and intensity', () => {
    const msByKind = { warmup: 5 * MIN, work: 16 * MIN, rest: 8 * MIN, cooldown: 5 * MIN };
    const moderate = estimateIntervalCalories({ msByKind, intensity: 'moderate', weightKg: 70 });
    // 70 × (4×10/60 + 3.5×8/60 + 8.5×16/60) = 70 × (0.6667 + 0.4667 + 2.2667) = 238
    expect(moderate).toBe(238);
    expect(estimateIntervalCalories({ msByKind, intensity: 'high', weightKg: 70 })).toBeGreaterThan(moderate);
    expect(estimateIntervalCalories({ msByKind: { warmup: 0, work: 0, rest: 0, cooldown: 0 }, intensity: 'low' })).toBe(0);
  });
});
