import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { useSettingsStore } from '@/data/stores/settingsStore';

export type MapSource = 'google' | 'apple' | 'osm';

/**
 * Which map tiles to show:
 * - the user's choice of OpenStreetMap always wins;
 * - iOS uses Apple Maps (free, no key);
 * - Android uses Google Maps in Expo Go (which ships its own key) or in a build
 *   configured with GOOGLE_MAPS_ANDROID_API_KEY; otherwise OpenStreetMap, so the
 *   map is never blank.
 */
export function useMapSource(): MapSource {
  const preferOsm = useSettingsStore((s) => s.settings.useOpenStreetMap);
  if (preferOsm) return 'osm';
  if (Platform.OS === 'ios') return 'apple';
  const hasKey = Boolean((Constants.expoConfig?.extra as { hasGoogleMapsKey?: boolean } | undefined)?.hasGoogleMapsKey);
  return isRunningInExpoGo() || hasKey ? 'google' : 'osm';
}

export const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const OSM_ATTRIBUTION = '© OpenStreetMap contributors';
