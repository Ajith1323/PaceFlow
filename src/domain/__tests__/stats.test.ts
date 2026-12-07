import {
  addDays,
  buildDashboardSummary,
  currentStreak,
  startOfDay,
  startOfWeek,
  weekBuckets,
} from '../calculations/stats';
import type { Activity } from '../models/activity';

/** Local-time helper: new Date(y, m-1, d, h). */
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();

let seq = 0;
function activity(startedAt: number, partial: Partial<Activity> = {}): Activity {
  const durationSec = partial.durationSec ?? 1800;
  return {
    id: `a${seq++}`,
    type: 'outdoor_run',
    startedAt,
    endedAt: startedAt + durationSec * 1000,
    durationSec,
    caloriesKcal: 300,
    ...partial,
  };
}

// Wednesday 2026-12-09, 15:00 local
const NOW = at(2026, 12, 9, 15);

describe('date helpers', () => {
  it('startOfWeek returns Monday midnight', () => {
    const monday = new Date(startOfWeek(NOW));
    expect(monday.getDay()).toBe(1);
    expect(monday.getDate()).toBe(7);
    expect(monday.getHours()).toBe(0);
  });

  it('startOfWeek on a Sunday goes back to the previous Monday', () => {
    expect(new Date(startOfWeek(at(2026, 12, 13))).getDate()).toBe(7);
  });

  it('addDays moves by calendar days', () => {
    expect(new Date(addDays(startOfDay(NOW), 1)).getDate()).toBe(10);
  });
});

describe('currentStreak', () => {
  it('is 0 with no activities', () => {
    expect(currentStreak([], NOW)).toBe(0);
  });

  it('counts consecutive days including today', () => {
    const acts = [activity(at(2026, 12, 9, 7)), activity(at(2026, 12, 8)), activity(at(2026, 12, 7))];
    expect(currentStreak(acts, NOW)).toBe(3);
  });

  it('keeps the streak alive from yesterday if today is not done yet', () => {
    const acts = [activity(at(2026, 12, 8)), activity(at(2026, 12, 7))];
    expect(currentStreak(acts, NOW)).toBe(2);
  });

  it('breaks on a missed day', () => {
    const acts = [activity(at(2026, 12, 9, 7)), activity(at(2026, 12, 7))];
    expect(currentStreak(acts, NOW)).toBe(1);
  });

  it('is 0 when the last workout was two days ago', () => {
    expect(currentStreak([activity(at(2026, 12, 7))], NOW)).toBe(0);
  });

  it('counts multiple workouts on one day once', () => {
    const acts = [activity(at(2026, 12, 9, 7)), activity(at(2026, 12, 9, 18))];
    expect(currentStreak(acts, NOW)).toBe(1);
  });
});

describe('weekBuckets', () => {
  it('returns Monday–Sunday buckets with totals', () => {
    const acts = [
      activity(at(2026, 12, 7), { durationSec: 600 }),
      activity(at(2026, 12, 9, 7), { durationSec: 1200, distanceM: 4000 }),
      activity(at(2026, 12, 9, 8), { durationSec: 300 }),
      activity(at(2026, 12, 6), { durationSec: 999 }), // previous Sunday, excluded
    ];
    const buckets = weekBuckets(acts, NOW);
    expect(buckets.map((b) => b.label)).toEqual(['M', 'T', 'W', 'T', 'F', 'S', 'S']);
    expect(buckets[0]!.durationSec).toBe(600);
    expect(buckets[2]!.durationSec).toBe(1500);
    expect(buckets[2]!.count).toBe(2);
    expect(buckets[2]!.distanceM).toBe(4000);
    expect(buckets.reduce((s, b) => s + b.count, 0)).toBe(3);
  });
});

describe('buildDashboardSummary', () => {
  it('produces empty totals for no data', () => {
    const s = buildDashboardSummary([], NOW);
    expect(s.today).toEqual({ count: 0, durationSec: 0, distanceM: 0, caloriesKcal: 0 });
    expect(s.week.count).toBe(0);
    expect(s.weekDays).toHaveLength(7);
    expect(s.streakDays).toBe(0);
    expect(s.recent).toEqual([]);
  });

  it('separates today from the week and sorts recent newest first', () => {
    const acts = [
      activity(at(2026, 12, 7), { caloriesKcal: 100 }),
      activity(at(2026, 12, 9, 7), { caloriesKcal: 250, distanceM: 5000 }),
      activity(at(2026, 12, 8), { caloriesKcal: 50 }),
      activity(at(2026, 11, 30), { caloriesKcal: 999 }), // last week
    ];
    const s = buildDashboardSummary(acts, NOW, 3);
    expect(s.today.count).toBe(1);
    expect(s.today.caloriesKcal).toBe(250);
    expect(s.today.distanceM).toBe(5000);
    expect(s.week.count).toBe(3);
    expect(s.week.caloriesKcal).toBe(400);
    expect(s.recent).toHaveLength(3);
    expect(s.recent[0]!.startedAt).toBe(at(2026, 12, 9, 7));
    expect(s.recent[2]!.startedAt).toBe(at(2026, 12, 7));
  });

  it('does not count tomorrow as today', () => {
    const s = buildDashboardSummary([activity(at(2026, 12, 10, 1))], NOW);
    expect(s.today.count).toBe(0);
  });
});
