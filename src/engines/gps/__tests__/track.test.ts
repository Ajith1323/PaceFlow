import { EARTH_RADIUS_M } from '@/domain/calculations/geo';

import { splitAnnouncement, splitIntervalM, splitsPassed } from '../announcements';
import { buildRunActivity, runStats } from '../runSummary';
import { signalStatus } from '../signal';
import { computeSplits } from '../splits';
import { finishStopwatch, inCountdown, pauseStopwatch, resumeStopwatch, startNow, startStopwatch, stopwatchElapsed } from '../stopwatch';
import {
  addFix,
  averagePaceSecPerKm,
  currentPaceSecPerKm,
  currentSpeedMps,
  initialTrack,
  JUMP_RECOVERY_COUNT,
  openSegment,
  trackOptionsFor,
  type RawFix,
  type TrackState,
} from '../track';

const T0 = 1_800_000_000_000;
const RUN = trackOptionsFor('run');
const START = { latitude: 12.9716, longitude: 77.5946 };
const mPerDegLat = (EARTH_RADIUS_M * Math.PI) / 180;

/** A fix `northM` metres north of START at time T0 + tSec. */
const fixAt = (northM: number, tSec: number, accuracy: number | null = 5, eastM = 0, speed: number | null = null): RawFix => ({
  latitude: START.latitude + northM / mPerDegLat,
  longitude: START.longitude + eastM / (mPerDegLat * Math.cos((START.latitude * Math.PI) / 180)),
  accuracy,
  altitude: 900,
  speed,
  timestamp: T0 + tSec * 1000,
});

function feed(fixes: RawFix[], s: TrackState = initialTrack(), opts = RUN): TrackState {
  return fixes.reduce((acc, f) => addFix(acc, f, opts).state, s);
}

/** Steady run north at `mps` for `sec` seconds, one fix per second, with device speed like a real phone. */
const steady = (mps: number, sec: number, offsetM = 0, offsetSec = 0) =>
  Array.from({ length: sec + 1 }, (_, i) => fixAt(offsetM + i * mps, offsetSec + i, 5, 0, mps));

describe('addFix: distance', () => {
  it('measures a steady 1 km run accurately', () => {
    const s = feed(steady(3.333, 300)); // 5:00/km
    expect(s.distanceM).toBeCloseTo(1000, -1);
    expect(s.points).toHaveLength(301);
    expect(s.movingMs).toBe(300_000);
  });

  it('sums an L-shaped route leg by leg', () => {
    const north = steady(4, 50);
    const east = Array.from({ length: 50 }, (_, i) => fixAt(200, 51 + i, 5, (i + 1) * 4, 4));
    const s = feed([...north, ...east]);
    expect(s.distanceM).toBeCloseTo(400, -1);
  });
});

describe('addFix: filtering', () => {
  it('ignores readings with poor or unknown accuracy', () => {
    const r = addFix(initialTrack(), fixAt(0, 0, 80), RUN);
    expect(r.accepted).toBe(false);
    expect(r.reason).toBe('accuracy');
    expect(addFix(initialTrack(), fixAt(0, 0, null), RUN).reason).toBe('accuracy');
    // Still counts as a signal for the status pill.
    expect(r.state.lastFix?.timestamp).toBe(T0);
  });

  it('ignores invalid coordinates', () => {
    const r = addFix(initialTrack(), { ...fixAt(0, 0), latitude: 200 }, RUN);
    expect(r.reason).toBe('invalid');
  });

  it('ignores duplicate and out-of-order readings', () => {
    let s = feed([fixAt(0, 0), fixAt(10, 3)]);
    expect(addFix(s, fixAt(10, 3), RUN).reason).toBe('stale');
    expect(addFix(s, fixAt(5, 2), RUN).reason).toBe('stale');
    s = addFix(s, fixAt(20, 6), RUN).state;
    expect(s.points).toHaveLength(3);
  });

  it('does not accumulate distance from GPS jitter while standing still', () => {
    // 10 minutes standing, readings wandering ±4 m around one spot; device reports ~0 speed.
    const fixes = Array.from({ length: 600 }, (_, i) => fixAt(Math.sin(i) * 4, i, 8, Math.cos(i * 1.3) * 4, 0.1));
    const s = feed(fixes);
    expect(s.distanceM).toBe(0);
    expect(s.movingMs).toBe(0);
    expect(s.rejected.jitter).toBe(599);
  });

  it('keeps a coarser but accurate track when the device reports no speed', () => {
    const fixes = Array.from({ length: 301 }, (_, i) => fixAt(i * 3.333, i));
    const s = feed(fixes);
    expect(s.distanceM).toBeGreaterThan(990);
    expect(s.distanceM).toBeLessThanOrEqual(1000.5);
    expect(s.points.length).toBeLessThan(301);
  });

  it('keeps jitter small even when the device reports no speed', () => {
    const fixes = Array.from({ length: 600 }, (_, i) => fixAt(Math.sin(i) * 3, i, 8, Math.cos(i * 1.3) * 3));
    const s = feed(fixes);
    expect(s.distanceM).toBeLessThan(20);
  });

  it('still counts slow walking when the device reports movement', () => {
    const fixes = Array.from({ length: 121 }, (_, i) => fixAt(i * 1.2, i, 6, 0, 1.2));
    expect(feed(fixes).distanceM).toBeCloseTo(144, -1);
  });

  it('rejects implausible jumps but keeps tracking afterwards', () => {
    const before = steady(3, 20);
    const jump = fixAt(60 + 500, 21); // 500 m in 1 s
    const after = steady(3, 20, 63, 21);
    const s = feed([...before, jump, ...after.slice(1)]);
    expect(s.rejected.jump).toBe(1);
    expect(s.distanceM).toBeCloseTo(120, -1);
  });

  it('recovers when the earlier point was the outlier', () => {
    // An outlier gets accepted (plausible vs the first point), then the real track continues 300 m away.
    let s = feed([fixAt(0, 0), fixAt(30, 10)]);
    const real = Array.from({ length: JUMP_RECOVERY_COUNT + 3 }, (_, i) => fixAt(330 + i * 3, 11 + i, 5, 0, 3));
    s = feed(real, s);
    expect(s.rejected.jump).toBe(JUMP_RECOVERY_COUNT - 1);
    expect(s.segment).toBe(1);
    // The 300 m jump itself never counts.
    expect(s.distanceM).toBeLessThan(30 + 3 * 4 + 5);
  });

  it('allows higher speeds for cycling', () => {
    const fast = steady(15, 10); // 54 km/h
    expect(feed(fast, initialTrack(), RUN).rejected.jump).toBeGreaterThan(0);
    expect(feed(fast, initialTrack(), trackOptionsFor('cycle')).rejected.jump).toBe(0);
  });
});

describe('segments and pauses', () => {
  it('adds no distance across a pause, even if the runner moved', () => {
    let s = feed(steady(3, 30));
    s = openSegment(s); // paused, walked 200 m, resumed
    s = feed(steady(3, 30, 290, 120), s);
    expect(s.segment).toBe(1);
    expect(s.distanceM).toBeCloseTo(180, -1);
    expect(s.points.at(-1)?.segment).toBe(1);
  });

  it('openSegment is a no-op when a segment is already open', () => {
    const s = initialTrack();
    expect(openSegment(s)).toBe(s);
  });
});

describe('moving time (auto-pause)', () => {
  it('excludes stops from moving time', () => {
    let s = feed(steady(3, 60));
    // Stand still 60 s (jitter only), then continue.
    s = feed(Array.from({ length: 60 }, (_, i) => fixAt(180 + Math.sin(i), 61 + i, 6, 0, 0)), s);
    s = feed(steady(3, 60, 183, 122), s);
    expect(s.movingMs).toBeGreaterThanOrEqual(119_000);
    expect(s.movingMs).toBeLessThanOrEqual(121_000);
  });
});

describe('pace and speed', () => {
  it('reports current pace over the recent window', () => {
    const s = feed([...steady(2.5, 60), ...steady(4, 60, 150, 61).slice(1)]);
    const pace = currentPaceSecPerKm(s, T0 + 121_000)!;
    expect(pace).toBeCloseTo(250, -1); // 4 m/s = 4:10/km
  });

  it('has no current pace when stopped or the signal is stale', () => {
    const s = feed(steady(3, 60));
    expect(currentPaceSecPerKm(s, T0 + 120_000)).toBeUndefined();
    expect(currentPaceSecPerKm(initialTrack(), T0)).toBeUndefined();
  });

  it('prefers device speed when valid', () => {
    const s = feed(steady(3, 60));
    expect(currentSpeedMps(s, T0 + 60_000, 3.4)).toBe(3.4);
    expect(currentSpeedMps(s, T0 + 60_000, -1)).toBeCloseTo(3, 1);
  });

  it('average pace needs at least 50 m', () => {
    expect(averagePaceSecPerKm(40, 20_000)).toBeUndefined();
    expect(averagePaceSecPerKm(1000, 300_000)).toBe(300);
  });
});

describe('signalStatus', () => {
  it('reflects the latest reading', () => {
    expect(signalStatus(initialTrack(), T0)).toBe('searching');
    const good = feed([fixAt(0, 0, 5)]);
    expect(signalStatus(good, T0 + 1000)).toBe('good');
    expect(signalStatus(feed([fixAt(0, 0, 20)]), T0)).toBe('fair');
    expect(signalStatus(addFix(initialTrack(), fixAt(0, 0, 60), RUN).state, T0)).toBe('weak');
    expect(signalStatus(good, T0 + 20_000)).toBe('lost');
  });
});

describe('computeSplits', () => {
  it('interpolates km splits and reports a partial last split', () => {
    // 1 km at 5:00/km then 1.5 km at 4:00/km.
    const a = steady(1000 / 300, 300);
    const b = Array.from({ length: 360 }, (_, i) => fixAt(1000 + (i + 1) * (1000 / 240), 300 + i + 1, 5, 0, 1000 / 240));
    const splits = computeSplits(feed([...a, ...b]).points);
    expect(splits).toHaveLength(3);
    expect(splits[0]!.paceSecPerKm).toBeCloseTo(300, 0);
    expect(splits[1]!.paceSecPerKm).toBeCloseTo(240, 0);
    expect(splits[2]).toMatchObject({ partial: true });
    expect(splits[2]!.distanceM).toBeCloseTo(500, -1);
  });

  it('excludes pause time from split durations', () => {
    let s = feed(steady(5, 100)); // 500 m in 100 s
    s = openSegment(s);
    s = feed(steady(5, 100, 600, 400), s); // resumed 300 s later
    const [first] = computeSplits(s.points);
    expect(first!.durationMs).toBeCloseTo(200_000, -3);
  });

  it('supports mile splits', () => {
    const s = feed(steady(4, 500));
    expect(computeSplits(s.points, 1609.344, false)).toHaveLength(1);
  });
});

describe('stopwatch', () => {
  it('handles countdown, pause and resume', () => {
    let w = startStopwatch(T0, 3000);
    expect(inCountdown(w, T0 + 1000)).toBe(true);
    expect(stopwatchElapsed(w, T0 + 1000)).toBe(0);
    expect(stopwatchElapsed(w, T0 + 13_000)).toBe(10_000);
    w = pauseStopwatch(w, T0 + 13_000);
    w = resumeStopwatch(w, T0 + 60_000);
    expect(stopwatchElapsed(w, T0 + 70_000)).toBe(20_000);
    w = finishStopwatch(w, T0 + 70_000);
    expect(stopwatchElapsed(w, T0 + 999_999)).toBe(20_000);
    expect(w.finishedAt).toBe(T0 + 70_000);
  });

  it('startNow skips the countdown', () => {
    const w = startNow(startStopwatch(T0, 5000), T0 + 1000);
    expect(inCountdown(w, T0 + 1000)).toBe(false);
    expect(w.startedAt).toBe(T0 + 1000);
  });
});

describe('runStats and buildRunActivity', () => {
  const track = feed(steady(3.333, 600)); // 2 km in 10 min
  const clock = finishStopwatch(startStopwatch(T0), T0 + 660_000); // 11 min on the clock (1 min standing)

  it('uses active time without auto-pause and moving time with it', () => {
    expect(runStats({ type: 'outdoor_run', clock, track, now: T0, autoPause: false }).durationMs).toBe(660_000);
    const auto = runStats({ type: 'outdoor_run', clock, track, now: T0, autoPause: true });
    expect(auto.durationMs).toBe(600_000);
    expect(auto.avgPaceSecPerKm).toBeCloseTo(300, -1);
  });

  it('builds a valid activity', () => {
    const a = buildRunActivity({ id: 'r1', type: 'outdoor_run', clock, track, now: T0 + 999_999, autoPause: false, weightKg: 70, notes: ' easy ' });
    expect(a).toMatchObject({ id: 'r1', type: 'outdoor_run', startedAt: T0, endedAt: T0 + 660_000, durationSec: 660, notes: 'easy' });
    expect(a.distanceM).toBeCloseTo(2000, -1);
    expect(a.avgPaceSecPerKm).toBeCloseTo(330, -1);
    expect(a.caloriesKcal).toBeGreaterThan(100);
  });
});

describe('split announcements', () => {
  it('computes split intervals by units and setting', () => {
    expect(splitIntervalM('off', 'metric')).toBeUndefined();
    expect(splitIntervalM('full', 'metric')).toBe(1000);
    expect(splitIntervalM('half', 'metric')).toBe(500);
    expect(splitIntervalM('full', 'imperial')).toBeCloseTo(1609.344);
    expect(splitsPassed(1999.9, 1000)).toBe(1);
    expect(splitsPassed(2000, 1000)).toBe(2);
  });

  it('speaks distance, time and pace', () => {
    expect(splitAnnouncement({ distanceM: 2000, elapsedSec: 664, avgPaceSecPerKm: 332, units: 'metric' })).toBe(
      '2 kilometres. Time 11 minutes 4 seconds. Average pace 5 32 per kilometre.',
    );
    expect(splitAnnouncement({ distanceM: 1000, elapsedSec: 300, avgPaceSecPerKm: 305, units: 'metric' })).toBe(
      '1 kilometre. Time 5 minutes. Average pace 5 oh 5 per kilometre.',
    );
    expect(splitAnnouncement({ distanceM: 804.672, elapsedSec: 240, units: 'imperial' })).toBe('0.5 miles. Time 4 minutes.');
  });
});
