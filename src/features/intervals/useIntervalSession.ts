import { useCallback, useEffect, useMemo, useState } from 'react';

import { useIntervalSessionStore } from '@/data/stores/intervalSessionStore';
import { useSettingsStore } from '@/data/stores/settingsStore';
import { PAUSED_ANNOUNCEMENT, RESUMED_ANNOUNCEMENT, startAnnouncement } from '@/engines/interval/announcements';
import { snapshot, type Snapshot } from '@/engines/interval/engine';
import { cancelIntervalAlerts } from '@/services/backgroundAlerts';
import { coach } from '@/services/coach';

import { cueCursor } from './cueCursor';
import { coachOptionsFor, playIntervalCue } from './intervalCues';

/**
 * View-model for screens showing the interval session: a display clock and the
 * user actions. Cues and timing side effects live in IntervalController.
 */
export function useIntervalSession(tickMs = 200) {
  const session = useIntervalSessionStore((s) => s.session);
  const [now, setNow] = useState(() => Date.now());
  const status = session?.engine.status;

  useEffect(() => {
    if (status !== 'running') return;
    const id = setInterval(() => setNow(Date.now()), tickMs);
    return () => clearInterval(id);
  }, [status, tickMs]);

  const snap: Snapshot | null = useMemo(() => (session ? snapshot(session.engine, session.timeline, now) : null), [session, now]);

  const opts = () => coachOptionsFor(useIntervalSessionStore.getState().session, useSettingsStore.getState().settings);

  const pause = useCallback((announce = true) => {
    useIntervalSessionStore.getState().pause(Date.now());
    if (announce) {
      coach.vibrate('tap', opts());
      coach.say(PAUSED_ANNOUNCEMENT, opts());
    }
    setNow(Date.now());
  }, []);

  const resume = useCallback((announce = true) => {
    useIntervalSessionStore.getState().resume(Date.now());
    if (announce) {
      coach.vibrate('tap', opts());
      coach.say(RESUMED_ANNOUNCEMENT, opts());
    }
    setNow(Date.now());
  }, []);

  const skip = useCallback(() => {
    const t = Date.now();
    const store = useIntervalSessionStore.getState();
    store.skip(t);
    const s = useIntervalSessionStore.getState().session;
    if (!s) return;
    const cur = snapshot(s.engine, s.timeline, t);
    // Announce where we landed and move the cue cursor past the skipped range.
    if (cur.phase === 'finished') {
      playIntervalCue({ type: 'finished' }, s, opts());
    } else if (cueCursor.get(s.id) === null) {
      coach.say(startAnnouncement(s.template.name, cur.segment, s.timeline), opts());
    } else if (cur.segment) {
      playIntervalCue({ type: 'segmentStart', segment: cur.segment }, s, opts());
    }
    cueCursor.set(s.id, cur.positionMs);
    setNow(t);
  }, []);

  const end = useCallback(() => {
    useIntervalSessionStore.getState().end(Date.now(), 'ended');
    coach.stop();
    void cancelIntervalAlerts();
    setNow(Date.now());
  }, []);

  return { session, snap, now, pause, resume, skip, end };
}
