import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { useProfileStore } from '@/data/stores/profileStore';
import { flushRunSession, useRunSessionStore } from '@/data/stores/runSessionStore';
import { useSettingsStore } from '@/data/stores/settingsStore';
import { GPS_BACK_ANNOUNCEMENT, GPS_LOST_ANNOUNCEMENT, splitAnnouncement, splitIntervalM, splitsPassed } from '@/engines/gps/announcements';
import { runStats } from '@/engines/gps/runSummary';
import { signalStatus } from '@/engines/gps/signal';
import { inCountdown } from '@/engines/gps/stopwatch';
import { coach } from '@/services/coach';
import { startTracking, stopTracking } from '@/services/location/tracker';

import { GPS_ACTIVITY_LABEL } from './runLabels';

const TICK_MS = 500;
const KEEP_AWAKE_TAG = 'paceflow-run';

/**
 * Runs the active GPS activity's side effects for the whole app, whichever screen
 * is open: starts/stops location tracking, announces splits and GPS signal changes,
 * keeps the screen awake and persists progress when the app is backgrounded.
 * Mounted once in the root layout; renders nothing.
 */
export function RunController() {
  const session = useRunSessionStore((s) => s.session);
  const gpsAccuracy = useSettingsStore((s) => s.settings.gpsAccuracy);
  const keepScreenOn = useSettingsStore((s) => s.settings.keepScreenOn);
  const startedRef = useRef<string | null>(null);
  const lastCountdownRef = useRef<number | null>(null);

  const id = session?.id;
  const status = session?.clock.status;
  const finished = !session || status === 'finished';
  const type = session?.type;

  // Location tracking runs from start to finish (including pauses, so the map
  // keeps showing where you are); readings during pauses aren't recorded.
  useEffect(() => {
    const { setTracking } = useRunSessionStore.getState();
    if (finished || !type) {
      void stopTracking();
      setTracking({ mode: null });
      return;
    }
    let cancelled = false;
    startTracking(gpsAccuracy, GPS_ACTIVITY_LABEL[type])
      .then((mode) => !cancelled && setTracking({ mode }))
      .catch((e: unknown) => !cancelled && setTracking({ mode: null, error: e instanceof Error ? e.message : 'Location unavailable' }));
    return () => {
      cancelled = true;
    };
  }, [id, finished, type, gpsAccuracy]);

  // Restored mid-run: don't re-announce the start.
  useEffect(() => {
    if (!session || startedRef.current === session.id) return;
    const inProgress = Date.now() - session.clock.startedAt > 1500;
    startedRef.current = inProgress ? session.id : null;
    lastCountdownRef.current = null;
  }, [session]);

  // Voice cues: countdown, start, splits, GPS signal.
  useEffect(() => {
    if (status !== 'running') return;
    const tick = setInterval(() => {
      const store = useRunSessionStore.getState();
      const s = store.session;
      if (!s || s.clock.status !== 'running') return;
      const settings = useSettingsStore.getState().settings;
      const opts = { voice: settings.voiceEnabled, vibration: settings.vibrationEnabled };
      const t = Date.now();

      if (inCountdown(s.clock, t)) {
        const secs = Math.ceil(((s.clock.runStartedAt ?? t) - t) / 1000);
        if (secs !== lastCountdownRef.current && secs <= 3) {
          coach.vibrate('tick', opts);
          coach.sayShort(String(secs), opts);
        }
        lastCountdownRef.current = secs;
        return;
      }

      if (startedRef.current !== s.id) {
        startedRef.current = s.id;
        coach.vibrate('segment', opts);
        coach.say(`${GPS_ACTIVITY_LABEL[s.type]} started.`, opts);
        return;
      }

      // Distance splits.
      const intervalM = splitIntervalM(settings.splitAnnouncements, settings.units);
      if (intervalM) {
        const passed = splitsPassed(s.track.distanceM, intervalM);
        if (passed > s.announcedSplits) {
          const stats = runStats({
            type: s.type,
            clock: s.clock,
            track: s.track,
            now: t,
            autoPause: s.autoPause,
            weightKg: useProfileStore.getState().profile.weightKg,
          });
          coach.vibrate('tick', opts);
          coach.sayShort(
            splitAnnouncement({ distanceM: passed * intervalM, elapsedSec: stats.durationMs / 1000, avgPaceSecPerKm: stats.avgPaceSecPerKm, units: settings.units }),
            opts,
          );
          store.setAnnounced({ announcedSplits: passed });
        }
      }

      // GPS signal lost / back.
      const signal = signalStatus(s.track, t);
      if (signal === 'lost' && !s.signalLostAnnounced && s.track.lastFix) {
        coach.sayShort(GPS_LOST_ANNOUNCEMENT, opts);
        store.setAnnounced({ signalLostAnnounced: true });
      } else if (signal !== 'lost' && s.signalLostAnnounced) {
        coach.sayShort(GPS_BACK_ANNOUNCEMENT, opts);
        store.setAnnounced({ signalLostAnnounced: false });
      }
    }, TICK_MS);
    return () => clearInterval(tick);
  }, [status]);

  // Keep the screen on while recording, if enabled.
  const active = !finished;
  useEffect(() => {
    if (!active || !keepScreenOn) return;
    activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => undefined);
    return () => {
      deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => undefined);
    };
  }, [active, keepScreenOn]);

  // Save progress whenever the app leaves the foreground.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') flushRunSession();
    });
    return () => sub.remove();
  }, []);

  return null;
}
