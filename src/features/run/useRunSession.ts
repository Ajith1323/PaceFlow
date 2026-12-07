import { useCallback, useEffect, useMemo, useState } from 'react';

import { useIntervalSessionStore } from '@/data/stores/intervalSessionStore';
import { useProfileStore } from '@/data/stores/profileStore';
import { useRunSessionStore } from '@/data/stores/runSessionStore';
import { useSettingsStore } from '@/data/stores/settingsStore';
import { runStats } from '@/engines/gps/runSummary';
import { signalStatus } from '@/engines/gps/signal';
import { inCountdown } from '@/engines/gps/stopwatch';
import { currentPaceSecPerKm, currentSpeedMps } from '@/engines/gps/track';
import { coach } from '@/services/coach';

/**
 * View-model for the live GPS activity: display clock, derived stats and user
 * actions. Tracking and voice cues are handled app-wide by RunController.
 * Pausing or finishing also pauses/ends a linked interval workout.
 */
export function useRunSession() {
  const session = useRunSessionStore((s) => s.session);
  const tracking = useRunSessionStore((s) => s.tracking);
  const weightKg = useProfileStore((s) => s.profile.weightKg);
  const [now, setNow] = useState(() => Date.now());
  const counting = session ? inCountdown(session.clock, now) : false;
  const status = session?.clock.status;

  useEffect(() => {
    if (status !== 'running') return;
    const id = setInterval(() => setNow(Date.now()), counting ? 250 : 1000);
    return () => clearInterval(id);
  }, [status, counting]);

  const view = useMemo(() => {
    if (!session) return null;
    const stats = runStats({ type: session.type, clock: session.clock, track: session.track, now, autoPause: session.autoPause, weightKg });
    const live = status === 'running' && !counting;
    const pace = live ? currentPaceSecPerKm(session.track, now) : undefined;
    const last = session.track.points.at(-1);
    return {
      stats,
      countdownSec: counting ? Math.max(1, Math.ceil(((session.clock.runStartedAt ?? now) - now) / 1000)) : 0,
      signal: signalStatus(session.track, now),
      currentPace: pace,
      speedMps: live ? currentSpeedMps(session.track, now, session.lastSpeed) : 0,
      /** No recent movement while running with auto-pause on. */
      autoPaused: session.autoPause && status === 'running' && !counting && (!last || now - last.timestamp > 8000),
    };
  }, [session, now, weightKg, counting, status]);

  const voice = () => {
    const s = useSettingsStore.getState().settings;
    return { voice: s.voiceEnabled, vibration: s.vibrationEnabled };
  };

  const pause = useCallback(() => {
    const t = Date.now();
    useRunSessionStore.getState().pause(t);
    if (useIntervalSessionStore.getState().session?.linkedToRun) useIntervalSessionStore.getState().pause(t);
    coach.vibrate('tap', voice());
    coach.say('Paused.', voice());
    setNow(t);
  }, []);

  const resume = useCallback(() => {
    const t = Date.now();
    useRunSessionStore.getState().resume(t);
    if (useIntervalSessionStore.getState().session?.linkedToRun) useIntervalSessionStore.getState().resume(t);
    coach.vibrate('tap', voice());
    coach.say('Resuming.', voice());
    setNow(t);
  }, []);

  const startNow = useCallback(() => {
    const t = Date.now();
    useRunSessionStore.getState().startNow(t);
    const linked = useIntervalSessionStore.getState().session;
    if (linked?.linkedToRun) useIntervalSessionStore.getState().skip(t); // skips the interval countdown too
    setNow(t);
  }, []);

  const finish = useCallback(() => {
    const t = Date.now();
    useRunSessionStore.getState().finish(t);
    const linked = useIntervalSessionStore.getState().session;
    if (linked?.linkedToRun && linked.engine.status !== 'finished') useIntervalSessionStore.getState().end(t, 'ended');
    coach.stop();
    coach.vibrate('finish', voice());
    setNow(t);
  }, []);

  return { session, tracking, view, now, pause, resume, startNow, finish };
}
