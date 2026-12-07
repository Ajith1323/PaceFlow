import type { LocationObject } from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

import { useRunSessionStore } from '@/data/stores/runSessionStore';
import type { RawFix } from '@/engines/gps/track';

/**
 * Background location task. Must be defined at module load (imported from the root
 * layout), so the OS can deliver locations even when the app was started in the
 * background by the location service. Only used in development/production builds;
 * Expo Go doesn't support background location.
 */
export const LOCATION_TASK = 'paceflow-location';

export function toRawFix(l: LocationObject): RawFix {
  return {
    latitude: l.coords.latitude,
    longitude: l.coords.longitude,
    accuracy: l.coords.accuracy,
    altitude: l.coords.altitude,
    speed: l.coords.speed,
    timestamp: l.timestamp,
  };
}

if (Platform.OS !== 'web') {
  try {
    TaskManager.defineTask<{ locations?: LocationObject[] }>(LOCATION_TASK, async ({ data, error }) => {
      if (error || !data?.locations?.length) return;
      useRunSessionStore.getState().addFixes(data.locations.map(toRawFix));
    });
  } catch (e) {
    if (__DEV__) console.warn('[PaceFlow] Could not define location task', e);
  }
}
