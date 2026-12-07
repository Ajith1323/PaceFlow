import type { IntervalSession } from '@/data/stores/intervalSessionStore';
import type { AppSettings } from '@/domain/models/settings';
import { FINISHED_ANNOUNCEMENT, HALFWAY_ANNOUNCEMENT, segmentAnnouncement } from '@/engines/interval/announcements';
import type { Cue } from '@/engines/interval/cues';
import { coach, type CoachOptions } from '@/services/coach';

/** Voice/vibration are on only when both the global setting and the workout allow them. */
export function coachOptionsFor(session: IntervalSession | null, settings: AppSettings): CoachOptions {
  return {
    voice: settings.voiceEnabled && (session?.template.voice ?? true),
    vibration: settings.vibrationEnabled && (session?.template.vibration ?? true),
  };
}

export const LINKED_FINISHED_ANNOUNCEMENT = 'Intervals complete. Keep going, or finish when you are ready.';

export function playIntervalCue(cue: Cue, session: IntervalSession, opts: CoachOptions) {
  switch (cue.type) {
    case 'segmentStart':
      coach.vibrate('segment', opts);
      coach.say(segmentAnnouncement(cue.segment, session.timeline), opts);
      break;
    case 'countdown':
      coach.vibrate('tick', opts);
      coach.sayShort(String(cue.secondsLeft), opts);
      break;
    case 'halfway':
      coach.say(HALFWAY_ANNOUNCEMENT, opts);
      break;
    case 'finished':
      coach.vibrate('finish', opts);
      coach.say(session.linkedToRun ? LINKED_FINISHED_ANNOUNCEMENT : FINISHED_ANNOUNCEMENT, opts);
      break;
  }
}
