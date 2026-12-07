import { isRunningInExpoGo } from 'expo';
import * as Location from 'expo-location';
import { Linking, Platform } from 'react-native';

export type LocationAccess = {
  /** Location may be used while the app is open. */
  foreground: 'granted' | 'denied' | 'undetermined';
  /** The OS dialog can still be shown (otherwise the user must use Settings). */
  canAskAgain: boolean;
  /** Location services (GPS) are switched on for the device. */
  servicesEnabled: boolean;
  /** Tracking can continue with the screen locked. */
  background: 'granted' | 'denied' | 'undetermined' | 'unsupported';
};

/** Background location isn't available in Expo Go or on web. */
export const backgroundSupported = () => Platform.OS !== 'web' && !isRunningInExpoGo();

export async function getLocationAccess(): Promise<LocationAccess> {
  try {
    const [fg, servicesEnabled] = await Promise.all([
      Location.getForegroundPermissionsAsync(),
      Platform.OS === 'web' ? Promise.resolve(true) : Location.hasServicesEnabledAsync(),
    ]);
    let background: LocationAccess['background'] = 'unsupported';
    if (backgroundSupported()) {
      background = (await Location.getBackgroundPermissionsAsync()).status as LocationAccess['background'];
    }
    return { foreground: fg.status as LocationAccess['foreground'], canAskAgain: fg.canAskAgain, servicesEnabled, background };
  } catch {
    return { foreground: 'undetermined', canAskAgain: true, servicesEnabled: true, background: 'unsupported' };
  }
}

/** Shows the OS "while using the app" dialog. Call only after explaining why. */
export async function requestForegroundAccess(): Promise<boolean> {
  try {
    return (await Location.requestForegroundPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/**
 * Requests "allow all the time". On Android 11+ this opens the system settings
 * page, where the user picks "Allow all the time". Requires foreground access first.
 */
export async function requestBackgroundAccess(): Promise<boolean> {
  if (!backgroundSupported()) return false;
  try {
    return (await Location.requestBackgroundPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

export const openAppSettings = () => void Linking.openSettings().catch(() => undefined);
