import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useIntervalSessionStore } from '@/data/stores/intervalSessionStore';
import { useSettingsStore } from '@/data/stores/settingsStore';
import { planBackgroundAlerts } from '@/engines/interval/alertPlan';
import {
  FINISHED_ANNOUNCEMENT,
  HALFWAY_ANNOUNCEMENT,
  PAUSED_ANNOUNCEMENT,
  RESUMED_ANNOUNCEMENT,
  segmentAnnouncement,
  startAnnouncement,
} from '@/engines/interval/announcements';
import { collapseStaleCues, cuesBetween, type Cue } from '@/engines/interval/cues';
import { snapshot, type Snapshot } from '@/engines/interval/engine';
import { cancelIntervalAlerts, scheduleIntervalAlerts } from '@/services/backgroundAlerts';
import { coach, type CoachOptions } from '@/services/coach';

const TICK_MS = 200;
const KEEP_AWAKE_TAG = 'paceflow-interval';

/**
 * Drives the active interval session: ticks the UI, turns engine progress into
 * voice/vibration cues, handles background/foreground transitions and keeps the
 * screen awake. All timing comes from the engine (timestamps), so a missed or late
 * tick never affects accuracy, only how soon the UI updates.
 */
export function useIntervalRunner() {
  const session = useIntervalSessionStore((s) => s.session);
  const actions = useIntervalSessionStore.getState;
  const settings = useSettingsStore((s) => s.settings);

  const [now, setNow] = useState(() => Date.now());
  const snap: Snapshot | null = useMemo(
    () => (session ? snapshot(session.engine, session.timeline, now) : null),
    [session, now],
  );

  const coachOpts: CoachOptions = useMemo(
    () => ({
      voice: settings.voiceEnabled && (session?.template.voice ?? true),
      vibration: settings.vibrationEnabled && (session?.template.vibration ?? true),
    }),
    [settings.voiceEnabled, settings.vibrationEnabled, session?.template.voice, session?.template.vibration],
  );

  // Refs hold the latest values for the tick loop without restarting it.
  const optsRef = useRef(coachOpts);
  optsRef.current = coachOpts;
  const lastPosRef = useRef<number | null>(null);
  const lastTickRef = useRef(Date.now());
  const lastCountdownRef = useRef<number | null>(null);

  const playCue = useCallback((cue: Cue) => {
    const s = useIntervalSessionStore.getState().session;
    const opts = optsRef.current;
    if (!s) return;
    switch (cue.type) {
      case 'segmentStart':
        coach.vibrate('segment', opts);
        coach.say(segmentAnnouncement(cue.segment, s.timeline), opts);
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
        coach.say(FINISHED_ANNOUNCEMENT, opts);
        break;
    }
  }, []);

  /** One tick: advance the clock, emit cues for the time that passed, settle completion. */
  const tick = useCallback(() => {
    const store = useIntervalSessionStore.getState();
    const s = store.session;
    const t = Date.now();
    const gap = t - lastTickRef.current;
    lastTickRef.current = t;
    setNow(t);
    if (!s) return;

    const cur = snapshot(s.engine, s.timeline, t);

    // Pre-start countdown: "3", "2", "1".
    if (cur.phase === 'countdown') {
      const secs = Math.ceil(cur.countdownMs / 1000);
      if (secs !== lastCountdownRef.current && secs <= 3) {
        coach.vibrate('tick', optsRef.current);
        coach.sayShort(String(secs), optsRef.current);
      }
      lastCountdownRef.current = secs;
    }

    // Workout just began (after the countdown, or immediately): announce it once.
    if (cur.phase === 'running' && lastPosRef.current === null) {
      coach.vibrate('segment', optsRef.current);
      coach.say(startAnnouncement(s.template.name, s.timeline.segments[0], s.timeline), optsRef.current);
      lastPosRef.current = cur.positionMs;
    }

    if (cur.phase === 'running' || cur.phase === 'finished') {
      const from = lastPosRef.current ?? cur.positionMs;
      collapseStaleCues(cuesBetween(s.timeline, from, cur.positionMs), gap).forEach(playCue);
      lastPosRef.current = cur.positionMs;
    }

    if (cur.phase === 'finished' && s.engine.status !== 'finished') store.settle(t);
  }, [playCue]);

  const active = snap !== null && snap.phase !== 'finished' && snap.phase !== 'ready';
  const ticking = snap?.phase === 'running' || snap?.phase === 'countdown';

  // When (re)opening the screen mid-workout, don't replay the start or cues for time
  // already passed. A workout that started moments ago still gets its announcement.
  useEffect(() => {
    if (!session) return;
    const t = Date.now();
    const cur = snapshot(session.engine, session.timeline, t);
    const startedAt = session.engine.startedAt;
    const inProgress = startedAt !== undefined && t - startedAt > 1500;
    lastPosRef.current = inProgress || cur.phase === 'finished' ? cur.positionMs : null;
    lastCountdownRef.current = null;
    // Only on mount / new session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.id]);

  // Tick loop while running.
  useEffect(() => {
    if (!ticking) return;
    lastTickRef.current = Date.now();
    const id = setInterval(tick, TICK_MS);
    return () => clearInterval(id);
  }, [ticking, tick]);

  // Keep the screen on during the workout, if enabled.
  useEffect(() => {
    if (!active || !settings.keepScreenOn) return;
    activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => undefined);
    return () => {
      deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => undefined);
    };
  }, [active, settings.keepScreenOn]);

  // Background: hand cues to scheduled notifications. Foreground: take them back.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      const s = useIntervalSessionStore.getState().session;
      if (state === 'active') {
        void cancelIntervalAlerts();
        tick();
        return;
      }
      if (state === 'background' && s) {
        const t = Date.now();
        const cur = snapshot(s.engine, s.timeline, t);
        if (cur.phase === 'running') {
          void scheduleIntervalAlerts(planBackgroundAlerts(s.timeline, cur.positionMs, t), optsRef.current.vibration);
        }
      }
    });
    return () => sub.remove();
  }, [tick]);

  // Clean up alerts and speech if the session goes away (saved or discarded).
  useEffect(() => {
    if (session) return;
    void cancelIntervalAlerts();
    coach.stop();
  }, [session]);

  const pauseWorkout = useCallback(() => {
    actions().pause(Date.now());
    coach.vibrate('tap', optsRef.current);
    coach.say(PAUSED_ANNOUNCEMENT, optsRef.current);
    setNow(Date.now());
  }, [actions]);

  const resumeWorkout = useCallback(() => {
    const t = Date.now();
    actions().resume(t);
    lastTickRef.current = t;
    coach.vibrate('tap', optsRef.current);
    coach.say(RESUMED_ANNOUNCEMENT, optsRef.current);
    setNow(t);
  }, [actions]);

  const skipSegment = useCallback(() => {
    const t = Date.now();
    actions().skip(t);
    const s = useIntervalSessionStore.getState().session;
    if (!s) return;
    const cur = snapshot(s.engine, s.timeline, t);
    // Announce where we landed and suppress cues for the skipped range.
    if (cur.phase === 'finished') {
      playCue({ type: 'finished' });
    } else if (cur.phase === 'running' || cur.phase === 'paused') {
      if (lastPosRef.current === null) {
        coach.say(startAnnouncement(s.template.name, cur.segment, s.timeline), optsRef.current);
      } else if (cur.segment) {
        playCue({ type: 'segmentStart', segment: cur.segment });
      }
    }
    lastPosRef.current = cur.positionMs;
    setNow(t);
  }, [actions, playCue]);

  const endWorkout = useCallback(() => {
    actions().end(Date.now(), 'ended');
    coach.stop();
    void cancelIntervalAlerts();
    setNow(Date.now());
  }, [actions]);

  return { session, snap, now, pauseWorkout, resumeWorkout, skipSegment, endWorkout };
}
