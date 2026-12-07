import { formatDuration } from '@/domain/calculations/format';

import type { Timeline } from './timeline';

export type PlannedAlert = {
  /** Wall-clock time to deliver the alert (epoch ms). */
  at: number;
  title: string;
  body: string;
};

/**
 * Plans OS notifications for the upcoming segment changes, used while the app is
 * in the background or the screen is locked (when JS timers are suspended).
 * iOS allows at most 64 pending notifications, so the plan is capped.
 */
export function planBackgroundAlerts(
  timeline: Timeline,
  positionMs: number,
  now: number,
  limit = 48,
): PlannedAlert[] {
  const alerts: PlannedAlert[] = [];
  for (const seg of timeline.segments) {
    if (seg.startMs <= positionMs || seg.index === 0) continue;
    const roundInfo = seg.kind === 'work' && seg.round ? ` · Round ${seg.round} of ${timeline.totalRounds}` : '';
    alerts.push({
      at: now + (seg.startMs - positionMs),
      title: `${seg.label} · ${formatDuration(seg.durationMs / 1000)}`,
      body: `${seg.kind === 'rest' ? 'Recover' : seg.kind === 'work' ? 'Go!' : seg.label}${roundInfo}`,
    });
  }
  if (timeline.totalMs > positionMs) {
    alerts.push({ at: now + (timeline.totalMs - positionMs), title: 'Workout complete', body: 'Great job! Open PaceFlow to save it.' });
  }
  return alerts.slice(0, limit);
}
