import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

import { useRunSessionStore, type TrackingMode } from '@/data/stores/runSessionStore';
import type { GpsAccuracy } from '@/domain/models/settings';

import { LOCATION_TASK, toRawFix } from './locationTask';
import { backgroundSupported } from './permissions';

const ACCURACY: Record<GpsAccuracy, { accuracy: Location.LocationAccuracy; timeInterval: number; distanceInterval: number }> = {
  balanced: { accuracy: Location.LocationAccuracy.Balanced, timeInterval: 3000, distanceInterval: 5 },
  high: { accuracy: Location.LocationAccuracy.High, timeInterval: 1000, distanceInterval: 0 },
  best: { accuracy: Location.LocationAccuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 0 },
};

let foregroundSub: Location.LocationSubscription | null = null;

async function canTrackInBackground(): Promise<boolean> {
  if (!backgroundSupported()) return false;
  try {
    const [bg, available] = await Promise.all([Location.getBackgroundPermissionsAsync(), TaskManager.isAvailableAsync()]);
    return bg.granted && available;
  } catch {
    return false;
  }
}

/**
 * Starts delivering GPS readings to the run session. Uses the background location
 * service (with its required ongoing notification on Android) when permitted, so
 * tracking continues with the screen locked; otherwise watches location while the
 * app is in the foreground. Exactly one source runs at a time, so readings are
 * never duplicated.
 */
export async function startTracking(accuracy: GpsAccuracy, activityLabel: string): Promise<TrackingMode> {
  await stopTracking();
  const opts = ACCURACY[accuracy];

  if (await canTrackInBackground()) {
    try {
      await Location.startLocationUpdatesAsync(LOCATION_TASK, {
        ...opts,
        activityType: Location.LocationActivityType.Fitness,
        pausesUpdatesAutomatically: false,
        showsBackgroundLocationIndicator: true,
        foregroundService: {
          notificationTitle: `PaceFlow is recording your ${activityLabel.toLowerCase()}`,
          notificationBody: 'Distance and pace are being tracked. Tap to open.',
          notificationColor: '#14B8A6',
          killServiceOnDestroy: false,
        },
      });
      return 'background';
    } catch (e) {
      if (__DEV__) console.warn('[PaceFlow] Background tracking unavailable, using foreground', e);
    }
  }

  foregroundSub = await Location.watchPositionAsync(
    { accuracy: opts.accuracy, timeInterval: opts.timeInterval, distanceInterval: opts.distanceInterval },
    (loc) => useRunSessionStore.getState().addFixes([toRawFix(loc)]),
    (reason) => {
      if (__DEV__) console.warn('[PaceFlow] Location error', reason);
    },
  );
  return 'foreground';
}

export async function stopTracking(): Promise<void> {
  foregroundSub?.remove();
  foregroundSub = null;
  if (Platform.OS === 'web') return;
  try {
    if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK)) {
      await Location.stopLocationUpdatesAsync(LOCATION_TASK);
    }
  } catch {
    // Not started (e.g. Expo Go).
  }
}

/** One quick reading for the pre-run map, or null if unavailable. */
export async function getCurrentFix() {
  try {
    const loc = await Location.getCurrentPositionAsync({ accuracy: Location.LocationAccuracy.Balanced });
    return toRawFix(loc);
  } catch {
    return null;
  }
}
