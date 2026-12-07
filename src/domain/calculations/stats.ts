import type { Activity } from '../models/activity';

export type Totals = {
  count: number;
  durationSec: number;
  distanceM: number;
  caloriesKcal: number;
};

export type DayBucket = Totals & {
  /** Local midnight of the day, epoch ms. */
  dayStart: number;
  /** Single-letter weekday label, e.g. "M". */
  label: string;
};

export type DashboardSummary = {
  today: Totals;
  week: Totals;
  weekDays: DayBucket[];
  streakDays: number;
  recent: Activity[];
};

const EMPTY_TOTALS: Totals = { count: 0, durationSec: 0, distanceM: 0, caloriesKcal: 0 };
const WEEKDAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** Local midnight for the given timestamp. Uses the device time zone. */
export function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Local midnight on Monday of the week containing `ts` (ISO weeks start Monday). */
export function startOfWeek(ts: number): number {
  const d = new Date(startOfDay(ts));
  const daysSinceMonday = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - daysSinceMonday);
  return d.getTime();
}

/** Adds calendar days in local time (DST-safe, unlike adding 24h multiples). */
export function addDays(ts: number, days: number): number {
  const d = new Date(ts);
  d.setDate(d.getDate() + days);
  return d.getTime();
}

export function sumTotals(activities: readonly Activity[]): Totals {
  return activities.reduce<Totals>(
    (acc, a) => ({
      count: acc.count + 1,
      durationSec: acc.durationSec + a.durationSec,
      distanceM: acc.distanceM + (a.distanceM ?? 0),
      caloriesKcal: acc.caloriesKcal + a.caloriesKcal,
    }),
    { ...EMPTY_TOTALS },
  );
}

/** Activities whose start falls in [from, to). */
export function inRange(activities: readonly Activity[], from: number, to: number): Activity[] {
  return activities.filter((a) => a.startedAt >= from && a.startedAt < to);
}

/** Seven buckets, Monday → Sunday, for the week containing `now`. */
export function weekBuckets(activities: readonly Activity[], now: number): DayBucket[] {
  const monday = startOfWeek(now);
  return Array.from({ length: 7 }, (_, i) => {
    const dayStart = addDays(monday, i);
    const dayEnd = addDays(monday, i + 1);
    return {
      ...sumTotals(inRange(activities, dayStart, dayEnd)),
      dayStart,
      label: WEEKDAY_LABELS[new Date(dayStart).getDay()]!,
    };
  });
}

/**
 * Consecutive days with at least one activity, counting back from today.
 * If today has no activity yet, the streak continues from yesterday so it doesn't
 * "break" in the morning before the user has trained.
 */
export function currentStreak(activities: readonly Activity[], now: number): number {
  if (activities.length === 0) return 0;
  const activeDays = new Set(activities.map((a) => startOfDay(a.startedAt)));

  let day = startOfDay(now);
  if (!activeDays.has(day)) day = addDays(day, -1);

  let streak = 0;
  while (activeDays.has(day)) {
    streak++;
    day = addDays(day, -1);
  }
  return streak;
}

export function buildDashboardSummary(
  activities: readonly Activity[],
  now: number,
  recentLimit = 5,
): DashboardSummary {
  const todayStart = startOfDay(now);
  const weekStart = startOfWeek(now);
  const sorted = [...activities].sort((a, b) => b.startedAt - a.startedAt);

  return {
    today: sumTotals(inRange(activities, todayStart, addDays(todayStart, 1))),
    week: sumTotals(inRange(activities, weekStart, addDays(weekStart, 7))),
    weekDays: weekBuckets(activities, now),
    streakDays: currentStreak(activities, now),
    recent: sorted.slice(0, recentLimit),
  };
}

export type GoalProgress = { ratio: number; remaining: number; achieved: boolean };

/** Progress towards a count target, e.g. workouts per week. */
export function weeklyGoalProgress(count: number, target: number): GoalProgress {
  if (target <= 0) return { ratio: 1, remaining: 0, achieved: true };
  return {
    ratio: Math.min(1, count / target),
    remaining: Math.max(0, target - count),
    achieved: count >= target,
  };
}
