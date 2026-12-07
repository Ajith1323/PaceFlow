import Ionicons from '@expo/vector-icons/Ionicons';
import * as Location from 'expo-location';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, View } from 'react-native';

import { AppText, Button, Card, ChoiceSheet, ListRow, RowGroup, Screen, ScreenHeader, Segmented, type Choice } from '@/components/ui';
import { useIntervalSessionStore } from '@/data/stores/intervalSessionStore';
import { useRunSessionStore } from '@/data/stores/runSessionStore';
import { useSettingsStore } from '@/data/stores/settingsStore';
import { useTemplateStore } from '@/data/stores/templateStore';
import type { GpsActivityType } from '@/engines/gps/runSummary';
import { signalStatus } from '@/engines/gps/signal';
import { initialTrack, type RawFix } from '@/engines/gps/track';
import { describeStructure } from '@/features/intervals/describe';
import { ActiveRunBanner } from '@/features/run/components/ActiveRunBanner';
import { GpsStatusPill } from '@/features/run/components/GpsStatusPill';
import { RouteMap } from '@/features/run/components/RouteMap';
import { GPS_ACTIVITY_LABEL, isGpsActivityType } from '@/features/run/runLabels';
import { ensureAlertPermission } from '@/services/backgroundAlerts';
import { toRawFix } from '@/services/location/locationTask';
import {
  backgroundSupported,
  getLocationAccess,
  openAppSettings,
  requestBackgroundAccess,
  requestForegroundAccess,
  type LocationAccess,
} from '@/services/location/permissions';
import { useTheme } from '@/theme/ThemeProvider';

const TYPES: { value: GpsActivityType; label: string }[] = [
  { value: 'outdoor_run', label: 'Run' },
  { value: 'walk', label: 'Walk' },
  { value: 'cycling', label: 'Ride' },
];

/** Low-power location preview for the pre-run screen, so the user can wait for a good fix. */
function usePreviewFix(enabled: boolean) {
  const [fix, setFix] = useState<RawFix | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let sub: Location.LocationSubscription | null = null;
    let cancelled = false;
    Location.watchPositionAsync({ accuracy: Location.LocationAccuracy.High, timeInterval: 2000, distanceInterval: 0 }, (l) => setFix(toRawFix(l)))
      .then((s) => (cancelled ? s.remove() : (sub = s)))
      .catch(() => undefined);
    return () => {
      cancelled = true;
      sub?.remove();
    };
  }, [enabled]);
  return fix;
}

export default function RunSetupScreen() {
  const { colors, spacing, radius } = useTheme();
  const params = useLocalSearchParams<{ type?: string }>();
  const settings = useSettingsStore((s) => s.settings);
  const templates = useTemplateStore((s) => s.templates);
  const activeRun = useRunSessionStore((s) => s.session);

  const [type, setType] = useState<GpsActivityType>(isGpsActivityType(params.type) ? params.type : 'outdoor_run');
  const [templateId, setTemplateId] = useState<string>('none');
  const [sheet, setSheet] = useState(false);
  const [access, setAccess] = useState<LocationAccess | null>(null);
  const [starting, setStarting] = useState(false);

  const refreshAccess = useCallback(() => {
    void getLocationAccess().then(setAccess);
  }, []);

  // Re-check after returning from system settings.
  useFocusEffect(refreshAccess);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refreshAccess());
    return () => sub.remove();
  }, [refreshAccess]);

  const granted = access?.foreground === 'granted' && access.servicesEnabled;
  const fix = usePreviewFix(granted && !activeRun);
  const signal = useMemo(
    () => signalStatus({ ...initialTrack(), lastFix: fix ? { timestamp: fix.timestamp, accuracy: fix.accuracy } : undefined }, Date.now()),
    [fix],
  );

  const templateChoices: Choice<string>[] = [
    { value: 'none', label: 'Off', description: 'Just track distance and pace' },
    ...templates.map((t) => ({ value: t.id, label: t.name, description: describeStructure(t) })),
  ];
  const template = templates.find((t) => t.id === templateId);

  const askForeground = async () => {
    await requestForegroundAccess();
    refreshAccess();
  };

  const askBackground = async () => {
    await requestBackgroundAccess();
    refreshAccess();
  };

  const start = async () => {
    setStarting(true);
    const now = Date.now();
    const countdownMs = settings.countdownSec * 1000;
    if (template) {
      await ensureAlertPermission();
      useIntervalSessionStore.getState().begin(template, now, countdownMs, true);
    }
    useRunSessionStore.getState().begin({ type, now, countdownMs, autoPause: settings.autoPause, intervalTemplateId: template?.id });
    setStarting(false);
    router.replace('/run/session');
  };

  return (
    <Screen>
      <ScreenHeader title="GPS activity" />

      {activeRun ? (
        <>
          <ActiveRunBanner />
          <AppText color="textSubtle">Finish or save your current activity before starting a new one.</AppText>
        </>
      ) : !access ? null : !access.servicesEnabled ? (
        <Card style={{ gap: spacing.md }}>
          <AppText variant="heading">Location is turned off</AppText>
          <AppText color="textSubtle">Turn on Location (GPS) in your phone's quick settings, then come back.</AppText>
          <Button label="Check again" variant="secondary" onPress={refreshAccess} />
        </Card>
      ) : access.foreground !== 'granted' ? (
        <Card style={{ gap: spacing.md }}>
          <View style={{ width: 56, height: 56, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="location" size={28} color={colors.primaryText} />
          </View>
          <AppText variant="heading">Allow location to map your route</AppText>
          <AppText color="textSubtle">
            PaceFlow uses your location only while you record an activity, to measure distance, pace and draw your route.
            It stays on this device and is never shared.
          </AppText>
          {access.canAskAgain ? (
            <Button label="Allow location" icon="location" onPress={() => void askForeground()} />
          ) : (
            <>
              <AppText variant="caption" color="danger">
                Location access was declined. Enable it for PaceFlow in your phone settings.
              </AppText>
              <Button label="Open settings" icon="settings" onPress={openAppSettings} />
            </>
          )}
        </Card>
      ) : (
        <>
          <View style={{ height: 220, borderRadius: radius.lg, overflow: 'hidden' }}>
            <RouteMap points={[]} current={fix} follow interactive={false} style={{ flex: 1 }} />
            <View style={{ position: 'absolute', top: spacing.sm, left: spacing.sm }}>
              <GpsStatusPill status={signal} />
            </View>
          </View>

          <Segmented<GpsActivityType> label="Activity" value={type} options={TYPES} onChange={setType} />

          <RowGroup
            footer={
              template
                ? `Voice and vibration cues guide your intervals while GPS records the route.`
                : 'Add an interval workout to run timed efforts while recording your route.'
            }
          >
            <ListRow icon="timer" iconColor="intervals" label="Intervals" value={template?.name ?? 'Off'} onPress={() => setSheet(true)} />
          </RowGroup>

          {backgroundSupported() && access.background !== 'granted' && (
            <Card style={{ gap: spacing.sm }}>
              <AppText variant="subheading">Keep tracking with the screen locked</AppText>
              <AppText variant="caption" color="textSubtle">
                Choose “Allow all the time” so your route keeps recording when the phone is in your pocket. PaceFlow
                shows a notification whenever it is recording.
              </AppText>
              <Button label="Allow background location" variant="secondary" onPress={() => void askBackground()} />
            </Card>
          )}
          {!backgroundSupported() && (
            <AppText variant="caption" color="textSubtle">
              In Expo Go, tracking works while PaceFlow is open. Keep the screen on during your activity (Settings →
              Keep screen on). Your own build records with the screen locked.
            </AppText>
          )}

          <Button
            label={`Start ${GPS_ACTIVITY_LABEL[type].toLowerCase()}`}
            icon="play"
            size="lg"
            loading={starting}
            onPress={() => void start()}
          />
          {(signal === 'searching' || signal === 'weak') && (
            <AppText variant="caption" color="textSubtle" align="center">
              Still finding GPS. You can start now; distance begins once the signal is good. Open sky helps.
            </AppText>
          )}
        </>
      )}

      <ChoiceSheet
        visible={sheet}
        title="Run with intervals"
        choices={templateChoices}
        selected={templateId}
        onSelect={setTemplateId}
        onClose={() => setSheet(false)}
      />
    </Screen>
  );
}
