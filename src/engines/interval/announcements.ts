import type { Segment, Timeline } from './timeline';

/** 90_000 → "1 minute 30 seconds", 120_000 → "2 minutes", 45_000 → "45 seconds". */
export function spokenDuration(ms: number): string {
  const total = Math.round(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  const part = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;
  if (m === 0) return part(s, 'second');
  if (s === 0) return part(m, 'minute');
  return `${part(m, 'minute')} ${part(s, 'second')}`;
}

/** What the voice coach says when a segment begins. */
export function segmentAnnouncement(seg: Segment, timeline: Timeline): string {
  const dur = spokenDuration(seg.durationMs);
  switch (seg.kind) {
    case 'warmup':
      return `Warm up. ${dur}.`;
    case 'cooldown':
      return `Cool down. ${dur}.`;
    case 'work': {
      const round = seg.round ?? 1;
      const which = round === timeline.totalRounds && timeline.totalRounds > 1 ? 'Last round' : `Round ${round} of ${timeline.totalRounds}`;
      return `${seg.label}. ${dur}. ${which}.`;
    }
    case 'rest':
      return `${seg.label}. ${dur}.`;
  }
}

export function startAnnouncement(workoutName: string, first: Segment | undefined, timeline: Timeline): string {
  const lead = `Starting ${workoutName}.`;
  return first ? `${lead} ${segmentAnnouncement(first, timeline)}` : lead;
}

export const FINISHED_ANNOUNCEMENT = 'Workout complete. Great job!';
export const HALFWAY_ANNOUNCEMENT = 'Halfway.';
export const PAUSED_ANNOUNCEMENT = 'Paused.';
export const RESUMED_ANNOUNCEMENT = 'Resuming.';
