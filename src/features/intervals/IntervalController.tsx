import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { useIntervalSessionStore } from '@/data/stores/intervalSessionStore';
import { useSettingsStore } from '@/data/stores/settingsStore';
import { planBackgroundAlerts } from '@/engines/interval/alertPlan';
import { startAnnouncement } from '@/engines/interval/announcements';
import { collapseStaleCues, cuesBetween } from '@/engines/interval/cues';
import { snapshot } from '@/engines/interval/engine';
import { cancelIntervalAlerts, scheduleIntervalAlerts } from '@/services/backgroundAlerts';
import { coach } from '@/services/coach';

import { cueCursor } from './cueCursor';
import { coachOptionsFor, playIntervalCue } from './intervalCues';

const TICK_MS = 200;
const KEEP_AWAKE_TAG = 'paceflow-interval';

/**
 * Runs the active interval session's side effects for the whole app, regardless of
 * which screen is open: cues (voice/vibration), completion, lock-screen alerts and
 * keep-awake. Mounted once in the root layout; renders nothing.
 */
export function IntervalController() {
  const session = useIntervalSessionStore((s) => s.session);
  const keepScreenOn = useSettingsStore((s) => s.settings.keepScreenOn);
  const lastTickRef = useRef(Date.now());
  const lastCountdownRef = useRef<number | null>(null);

  const status = session?.engine.status;
  const active = status === 'running' || status === 'paused';

  // New or restored session: don't replay what already happened.
  useEffect(() => {
    if (!session || cueCursor.has(session.id)) return;
    const t = Date.now();
    const cur = snapshot(session.engine, session.timeline, t);
    const startedAt = session.engine.startedAt;
    const inProgress = startedAt !== undefined && t - startedAt > 1500;
    cueCursor.set(session.id, inProgress || cur.phase === 'finished' ? cur.positionMs : null);
    lastCountdownRef.current = null;
  }, [session]);

  // Tick loop while running (including the pre-start countdown).
  useEffect(() => {
    if (status !== 'running') return;
    lastTickRef.current = Date.now();
    const id = setInterval(() => {
      const store = useIntervalSessionStore.getState();
      const s = store.session;
      if (!s) return;
      const t = Date.now();
      const gap = t - lastTickRef.current;
      lastTickRef.current = t;
      const opts = coachOptionsFor(s, useSettingsStore.getState().settings);
      const cur = snapshot(s.engine, s.timeline, t);

      if (cur.phase === 'countdown') {
        const secs = Math.ceil(cur.countdownMs / 1000);
        if (secs !== lastCountdownRef.current && secs <= 3) {
          coach.vibrate('tick', opts);
          coach.sayShort(String(secs), opts);
        }
        lastCountdownRef.current = secs;
        return;
      }

      const last = cueCursor.get(s.id);
      if (cur.phase === 'running' && last === null) {
        coach.vibrate('segment', opts);
        coach.say(startAnnouncement(s.template.name, s.timeline.segments[0], s.timeline), opts);
        cueCursor.set(s.id, cur.positionMs);
        return;
      }

      if (last !== null && (cur.phase === 'running' || cur.phase === 'finished')) {
        collapseStaleCues(cuesBetween(s.timeline, last, cur.positionMs), gap).forEach((c) => playIntervalCue(c, s, opts));
        cueCursor.set(s.id, cur.positionMs);
      }

      if (cur.phase === 'finished') store.settle(t);
    }, TICK_MS);
    return () => clearInterval(id);
  }, [status]);

  // Keep the screen on during the workout, if enabled.
  useEffect(() => {
    if (!active || !keepScreenOn) return;
    activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => undefined);
    return () => {
      deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => undefined);
    };
  }, [active, keepScreenOn]);

  // Background: hand cues to scheduled notifications. Foreground: take them back.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      const s = useIntervalSessionStore.getState().session;
      if (state === 'active') {
        void cancelIntervalAlerts();
        if (s) useIntervalSessionStore.getState().settle(Date.now());
        return;
      }
      if (state === 'background' && s) {
        const t = Date.now();
        const cur = snapshot(s.engine, s.timeline, t);
        if (cur.phase === 'running') {
          const opts = coachOptionsFor(s, useSettingsStore.getState().settings);
          void scheduleIntervalAlerts(planBackgroundAlerts(s.timeline, cur.positionMs, t), opts.vibration);
        }
      }
    });
    return () => sub.remove();
  }, []);

  // Session saved or discarded: stop any pending alerts and speech.
  useEffect(() => {
    if (session) return;
    void cancelIntervalAlerts();
    coach.stop();
  }, [session]);

  return null;
}
