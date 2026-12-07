import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Dynamic config layered on app.json. Secrets come from environment variables
 * (.env locally, EAS environment variables for cloud builds) and are never
 * committed. Everything here is optional: without a Google Maps key, Android
 * builds fall back to OpenStreetMap.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const googleMapsKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY?.trim() || undefined;

  return {
    ...(config as ExpoConfig),
    ios: {
      ...config.ios,
      infoPlist: {
        ...config.ios?.infoPlist,
        UIBackgroundModes: ['location'],
      },
    },
    android: {
      ...config.android,
      // Location and foreground-service permissions are added by the expo-location plugin.
      permissions: ['VIBRATE'],
    },
    plugins: [
      ...(config.plugins ?? []),
      [
        'expo-location',
        {
          locationWhenInUsePermission:
            'PaceFlow uses your location while you record an activity to measure distance and pace and draw your route.',
          locationAlwaysAndWhenInUsePermission:
            'Allow “Always” so PaceFlow keeps recording your route when your phone is locked during an activity.',
          isAndroidBackgroundLocationEnabled: true,
          isAndroidForegroundServiceEnabled: true,
        },
      ],
      ['react-native-maps', googleMapsKey ? { androidGoogleMapsApiKey: googleMapsKey } : {}],
    ],
    extra: {
      ...config.extra,
      /** Lets the app choose Google Maps only when a key was built in (else OpenStreetMap). */
      hasGoogleMapsKey: Boolean(googleMapsKey),
    },
  };
};
