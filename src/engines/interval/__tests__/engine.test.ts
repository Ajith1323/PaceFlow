import {
  elapsedMs,
  finish,
  initialEngineState,
  pause,
  positionMs,
  resume,
  settle,
  skip,
  snapshot,
  start,
  type EngineState,
} from '../engine';
import { buildTimeline } from '../timeline';

const SEC = 1000;
const MIN = 60 * SEC;
const T0 = 1_800_000_000_000; // arbitrary wall-clock origin

// Warm-up 1:00, 3 × (Run 0:30 + Walk 0:20), cool-down 1:00 = 4:30.
const timeline = buildTimeline({
  exerciseName: 'Run',
  restName: 'Walk',
  warmupSec: 60,
  workSec: 30,
  restSec: 20,
  rounds: 3,
  cooldownSec: 60,
});

const started = () => start(initialEngineState(), T0);

describe('lifecycle', () => {
  it('is ready until started', () => {
    const s = snapshot(initialEngineState(), timeline, T0);
    expect(s.phase).toBe('ready');
    expect(s.elapsedMs).toBe(0);
    expect(s.segment?.kind).toBe('warmup');
  });

  it('advances with wall-clock time', () => {
    const s = snapshot(started(), timeline, T0 + 75 * SEC);
    expect(s.phase).toBe('running');
    expect(s.elapsedMs).toBe(75 * SEC);
    expect(s.segment?.kind).toBe('work');
    expect(s.segment?.round).toBe(1);
    expect(s.segmentRemainingMs).toBe(15 * SEC);
    expect(s.nextSegment?.kind).toBe('rest');
  });

  it('excludes paused time from elapsed and from timeline progress', () => {
    let s: EngineState = started();
    s = pause(s, T0 + 10 * SEC);
    // Paused for 5 minutes.
    expect(snapshot(s, timeline, T0 + 5 * MIN).elapsedMs).toBe(10 * SEC);
    expect(snapshot(s, timeline, T0 + 5 * MIN).phase).toBe('paused');
    s = resume(s, T0 + 5 * MIN);
    const snap = snapshot(s, timeline, T0 + 5 * MIN + 20 * SEC);
    expect(snap.elapsedMs).toBe(30 * SEC);
    expect(snap.positionMs).toBe(30 * SEC);
  });

  it('ignores invalid transitions', () => {
    const ready = initialEngineState();
    expect(pause(ready, T0)).toBe(ready);
    expect(resume(started(), T0)).toEqual(started());
    const s = started();
    expect(start(s, T0 + 1)).toBe(s);
  });

  it('counts completed rounds', () => {
    expect(snapshot(started(), timeline, T0 + 89 * SEC).roundsCompleted).toBe(0);
    expect(snapshot(started(), timeline, T0 + 90 * SEC).roundsCompleted).toBe(1);
    expect(snapshot(started(), timeline, T0 + 3.5 * MIN).roundsCompleted).toBe(3);
  });
});

describe('pre-start countdown', () => {
  it('reports the countdown, then starts the workout', () => {
    const s = start(initialEngineState(), T0, 3 * SEC);
    const during = snapshot(s, timeline, T0 + 1 * SEC);
    expect(during.phase).toBe('countdown');
    expect(during.countdownMs).toBe(2 * SEC);
    expect(during.elapsedMs).toBe(0);
    const after = snapshot(s, timeline, T0 + 13 * SEC);
    expect(after.phase).toBe('running');
    expect(after.elapsedMs).toBe(10 * SEC);
    expect(s.startedAt).toBe(T0 + 3 * SEC);
  });

  it('skip during the countdown starts immediately', () => {
    const s = skip(start(initialEngineState(), T0, 5 * SEC), timeline, T0 + 1 * SEC);
    expect(snapshot(s, timeline, T0 + 1 * SEC).phase).toBe('running');
    expect(s.startedAt).toBe(T0 + 1 * SEC);
    expect(s.skipped).toEqual([]);
  });
});

describe('skip', () => {
  it('jumps to the next segment without adding elapsed time', () => {
    const s = skip(started(), timeline, T0 + 20 * SEC); // skip rest of warm-up
    const snap = snapshot(s, timeline, T0 + 20 * SEC);
    expect(snap.segment?.kind).toBe('work');
    expect(snap.positionMs).toBe(60 * SEC);
    expect(snap.elapsedMs).toBe(20 * SEC);
    expect(s.skipped).toEqual([[20 * SEC, 60 * SEC]]);
  });

  it('works while paused and keeps the workout paused', () => {
    const s = skip(pause(started(), T0 + 5 * SEC), timeline, T0 + 30 * SEC);
    expect(s.status).toBe('paused');
    expect(positionMs(s, timeline, T0 + 99 * SEC)).toBe(60 * SEC);
  });

  it('completes the workout when skipping the last segment', () => {
    let s: EngineState = started();
    for (let i = 0; i < timeline.segments.length; i++) s = skip(s, timeline, T0 + (i + 1) * SEC);
    expect(s.status).toBe('finished');
    expect(s.finishReason).toBe('completed');
    expect(s.finalPositionMs).toBe(timeline.totalMs);
  });
});

describe('finishing', () => {
  it('settles at the exact completion time, even when observed much later', () => {
    // App was in the background and only checked 10 minutes after the end.
    const late = T0 + timeline.totalMs + 10 * MIN;
    const s = settle(started(), timeline, late);
    expect(s.status).toBe('finished');
    expect(s.finishedAt).toBe(T0 + timeline.totalMs);
    expect(s.finalElapsedMs).toBe(timeline.totalMs);
  });

  it('accounts for pauses and skips in the completion time', () => {
    let s: EngineState = started();
    s = pause(s, T0 + 10 * SEC);
    s = resume(s, T0 + 70 * SEC); // 60 s pause
    s = skip(s, timeline, T0 + 80 * SEC); // at position 20 s → skip 40 s
    const done = settle(s, timeline, T0 + 1 * 60 * MIN);
    expect(done.finishedAt).toBe(T0 + timeline.totalMs + 60 * SEC - 40 * SEC);
    expect(done.finalElapsedMs).toBe(timeline.totalMs - 40 * SEC);
  });

  it('end early freezes elapsed and position', () => {
    const s = finish(started(), timeline, T0 + 100 * SEC, 'ended');
    expect(s.status).toBe('finished');
    expect(s.finishReason).toBe('ended');
    expect(elapsedMs(s, T0 + 999 * MIN)).toBe(100 * SEC);
    const snap = snapshot(s, timeline, T0 + 999 * MIN);
    expect(snap.phase).toBe('finished');
    expect(snap.positionMs).toBe(100 * SEC);
    expect(snap.nextSegment).toBeUndefined();
  });

  it('never reports position beyond the timeline', () => {
    const snap = snapshot(started(), timeline, T0 + 99 * MIN);
    expect(snap.positionMs).toBe(timeline.totalMs);
    expect(snap.progress).toBe(1);
    expect(snap.phase).toBe('finished');
  });
});

describe('timer accuracy', () => {
  it('stays exact under irregular, jittery ticks', () => {
    // Simulate a UI tick loop with random 50–700 ms gaps for the whole workout.
    let seed = 42;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const s = started();
    let now = T0;
    const boundaries: number[] = [];
    let lastIndex = 0;
    while (now < T0 + timeline.totalMs + 2 * SEC) {
      now += 50 + Math.floor(rand() * 650);
      const snap = snapshot(s, timeline, now);
      // Elapsed must always equal real time since start (capped at the total).
      expect(snap.elapsedMs).toBe(Math.min(now - T0, timeline.totalMs));
      if (snap.segmentIndex !== lastIndex) {
        boundaries.push(now - T0);
        lastIndex = snap.segmentIndex;
      }
    }
    // Every segment change is detected within one tick (≤ 700 ms) of its true start.
    timeline.segments.slice(1).forEach((seg, i) => {
      expect(boundaries[i]).toBeGreaterThanOrEqual(seg.startMs);
      expect(boundaries[i]! - seg.startMs).toBeLessThanOrEqual(700);
    });
  });

  it('survives a long background gap with no ticks at all', () => {
    const s = started();
    // Last tick at 10 s; next tick 2 minutes later (screen locked, JS suspended).
    const snap = snapshot(s, timeline, T0 + 130 * SEC);
    expect(snap.elapsedMs).toBe(130 * SEC);
    // 130 s = warm-up 60 + run 30 + walk 20 + 20 s into round 2 run
    expect(snap.segment).toMatchObject({ kind: 'work', round: 2 });
    expect(snap.segmentRemainingMs).toBe(10 * SEC);
  });

  it('round-trips through JSON (persisted mid-workout) without drift', () => {
    const s = pause(skip(started(), timeline, T0 + 5 * SEC), T0 + 70 * SEC);
    const restored = JSON.parse(JSON.stringify(s)) as EngineState;
    expect(snapshot(restored, timeline, T0 + 9 * MIN)).toEqual(snapshot(s, timeline, T0 + 9 * MIN));
  });
});
