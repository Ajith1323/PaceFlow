import Constants from 'expo-constants';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import {
  AppText,
  ChoiceSheet,
  ListRow,
  RowGroup,
  Screen,
  ScreenHeader,
  Segmented,
  StepperRow,
  ToggleRow,
  type Choice,
} from '@/components/ui';
import { isCloudSyncConfigured } from '@/config/env';
import { useActivityStore } from '@/data/stores/activityStore';
import { useProfileStore } from '@/data/stores/profileStore';
import { useSettingsStore } from '@/data/stores/settingsStore';
import { ACTIVITY_LABELS } from '@/domain/calculations/format';
import { ACTIVITY_TYPES, type ActivityType } from '@/domain/models/activity';
import {
  COUNTDOWN_OPTIONS,
  type AppSettings,
  type GpsAccuracy,
  type SplitAnnouncement,
  type ThemePreference,
  type UnitSystem,
} from '@/domain/models/settings';
import { exportAndShare, type ExportFormat } from '@/services/dataExport';
import { confirmAction } from '@/lib/confirm';
import { useTheme } from '@/theme/ThemeProvider';

const ACTIVITY_CHOICES: Choice<ActivityType>[] = ACTIVITY_TYPES.map((t) => ({ value: t, label: ACTIVITY_LABELS[t] }));

const GPS_CHOICES: Choice<GpsAccuracy>[] = [
  { value: 'balanced', label: 'Battery saver', description: 'Fewer location updates. Good for long walks.' },
  { value: 'high', label: 'High', description: 'Recommended for running and cycling.' },
  { value: 'best', label: 'Best', description: 'Most precise route; uses the most battery.' },
];

const COUNTDOWN_CHOICES: Choice<AppSettings['countdownSec']>[] = COUNTDOWN_OPTIONS.map((n) => ({
  value: n,
  label: n === 0 ? 'Off' : `${n} seconds`,
}));

function splitChoices(units: UnitSystem): Choice<SplitAnnouncement>[] {
  const u = units === 'metric' ? 'km' : 'mile';
  return [
    { value: 'off', label: 'Off' },
    { value: 'half', label: `Every ½ ${u}` },
    { value: 'full', label: `Every ${u}` },
  ];
}

type Sheet = 'activity' | 'countdown' | 'gps' | 'splits' | null;

const labelOf = <T,>(choices: Choice<T>[], value: T) => choices.find((c) => c.value === value)?.label ?? '';

export default function SettingsScreen() {
  const { spacing } = useTheme();
  const settings = useSettingsStore((s) => s.settings);
  const update = useSettingsStore((s) => s.update);
  const resetSettings = useSettingsStore((s) => s.reset);
  const profile = useProfileStore((s) => s.profile);
  const resetProfile = useProfileStore((s) => s.reset);
  const activities = useActivityStore((s) => s.activities);
  const clearAll = useActivityStore((s) => s.clearAll);

  const [sheet, setSheet] = useState<Sheet>(null);
  const [exporting, setExporting] = useState<ExportFormat | null>(null);

  const splits = splitChoices(settings.units);

  const runExport = async (format: ExportFormat) => {
    setExporting(format);
    try {
      await exportAndShare(format, { profile, settings, activities });
    } catch (e) {
      Alert.alert('Export failed', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setExporting(null);
    }
  };

  const confirmDeleteActivities = () =>
    confirmAction({
      title: 'Delete all activities?',
      message: `This permanently removes ${activities.length} ${activities.length === 1 ? 'activity' : 'activities'} from this device. Export a backup first if you want to keep them.`,
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: () => void clearAll(),
    });

  const confirmReset = () =>
    confirmAction({
      title: 'Reset profile and settings?',
      message: 'Your name, body details and all preferences return to defaults. Activities are kept.',
      confirmLabel: 'Reset',
      destructive: true,
      onConfirm: () => {
        resetProfile();
        resetSettings();
      },
    });

  return (
    <Screen>
      <ScreenHeader title="Settings" />

      <RowGroup title="Appearance">
        <View style={{ paddingVertical: spacing.md, gap: spacing.lg }}>
          <Segmented<ThemePreference>
            label="Theme"
            value={settings.theme}
            onChange={(theme) => update({ theme })}
            options={[
              { value: 'system', label: 'System' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
          />
          <Segmented<UnitSystem>
            label="Units"
            value={settings.units}
            onChange={(units) => update({ units })}
            options={[
              { value: 'metric', label: 'Metric (km, kg)' },
              { value: 'imperial', label: 'Imperial (mi, lb)' },
            ]}
          />
        </View>
      </RowGroup>

      <RowGroup title="Workout">
        <ListRow
          icon="star"
          label="Favourite activity"
          value={ACTIVITY_LABELS[settings.preferredActivity]}
          onPress={() => setSheet('activity')}
        />
        <StepperRow
          icon="calendar"
          label="Weekly goal"
          description="Workouts per week"
          value={settings.weeklyWorkoutTarget}
          min={1}
          max={14}
          onChange={(weeklyWorkoutTarget) => update({ weeklyWorkoutTarget })}
        />
        <ListRow
          icon="hourglass"
          label="Start countdown"
          value={labelOf(COUNTDOWN_CHOICES, settings.countdownSec)}
          onPress={() => setSheet('countdown')}
        />
        <ToggleRow
          icon="sunny"
          label="Keep screen on"
          description="During active workouts"
          value={settings.keepScreenOn}
          onValueChange={(keepScreenOn) => update({ keepScreenOn })}
        />
      </RowGroup>

      <RowGroup title="GPS" footer="Location is used only while you record a GPS workout, and stays on this device.">
        <ListRow
          icon="navigate"
          label="GPS accuracy"
          value={labelOf(GPS_CHOICES, settings.gpsAccuracy)}
          onPress={() => setSheet('gps')}
        />
        <ToggleRow
          icon="pause-circle"
          label="Auto-pause"
          description="Count only moving time when you stop"
          value={settings.autoPause}
          onValueChange={(autoPause) => update({ autoPause })}
        />
        <ToggleRow
          icon="map"
          label="OpenStreetMap"
          description="Use free OpenStreetMap maps (no Google key needed)"
          value={settings.useOpenStreetMap}
          onValueChange={(useOpenStreetMap) => update({ useOpenStreetMap })}
        />
      </RowGroup>

      <RowGroup title="Audio & haptics">
        <ToggleRow
          icon="volume-high"
          label="Voice coach"
          description="Spoken interval changes and splits"
          value={settings.voiceEnabled}
          onValueChange={(voiceEnabled) => update({ voiceEnabled })}
        />
        <ListRow
          icon="megaphone"
          label="Distance splits"
          value={labelOf(splits, settings.splitAnnouncements)}
          onPress={() => setSheet('splits')}
          disabled={!settings.voiceEnabled}
        />
        <ToggleRow
          icon="musical-notes"
          label="Lower music while speaking"
          value={settings.duckMusic}
          onValueChange={(duckMusic) => update({ duckMusic })}
          disabled={!settings.voiceEnabled}
        />
        <ToggleRow
          icon="phone-portrait"
          label="Vibration"
          description="Buzz when an interval changes"
          value={settings.vibrationEnabled}
          onValueChange={(vibrationEnabled) => update({ vibrationEnabled })}
        />
      </RowGroup>

      <RowGroup
        title="Notifications"
        footer="Notification permission is only requested when you first schedule a reminder."
      >
        <ToggleRow
          icon="notifications"
          label="Notifications"
          description="Goal progress and achievements"
          value={settings.notificationsEnabled}
          onValueChange={(notificationsEnabled) =>
            update(notificationsEnabled ? { notificationsEnabled } : { notificationsEnabled, workoutReminders: false })
          }
        />
        <ToggleRow
          icon="alarm"
          label="Workout reminders"
          value={settings.workoutReminders}
          onValueChange={(workoutReminders) => update({ workoutReminders })}
          disabled={!settings.notificationsEnabled}
        />
      </RowGroup>

      <RowGroup
        title="Data & privacy"
        footer="PaceFlow has no ads, tracking or analytics. Your data stays on this device unless you export it or turn on cloud sync."
      >
        <ListRow
          icon="cloud-download"
          label={exporting === 'json' ? 'Preparing backup…' : 'Export backup'}
          description="Profile, settings and activities (JSON)"
          onPress={() => void runExport('json')}
          disabled={exporting !== null}
        />
        <ListRow
          icon="grid"
          label={exporting === 'csv' ? 'Preparing file…' : 'Export activities'}
          description="Spreadsheet format (CSV)"
          onPress={() => void runExport('csv')}
          disabled={exporting !== null || activities.length === 0}
        />
        <ToggleRow
          icon="cloud"
          label="Cloud sync"
          description={isCloudSyncConfigured ? 'Back up to your Supabase project' : 'Not configured. Local-only mode'}
          value={settings.cloudSyncEnabled && isCloudSyncConfigured}
          onValueChange={(cloudSyncEnabled) => update({ cloudSyncEnabled })}
          disabled={!isCloudSyncConfigured}
        />
        <ListRow
          icon="trash"
          label="Delete all activities"
          onPress={confirmDeleteActivities}
          disabled={activities.length === 0}
          destructive
        />
        <ListRow icon="refresh" label="Reset profile & settings" onPress={confirmReset} destructive />
      </RowGroup>

      <AppText variant="caption" color="textSubtle" align="center">
        PaceFlow {Constants.expoConfig?.version ?? ''}
      </AppText>

      <ChoiceSheet
        visible={sheet === 'activity'}
        title="Favourite activity"
        choices={ACTIVITY_CHOICES}
        selected={settings.preferredActivity}
        onSelect={(preferredActivity) => update({ preferredActivity })}
        onClose={() => setSheet(null)}
      />
      <ChoiceSheet
        visible={sheet === 'countdown'}
        title="Start countdown"
        choices={COUNTDOWN_CHOICES}
        selected={settings.countdownSec}
        onSelect={(countdownSec) => update({ countdownSec })}
        onClose={() => setSheet(null)}
      />
      <ChoiceSheet
        visible={sheet === 'gps'}
        title="GPS accuracy"
        choices={GPS_CHOICES}
        selected={settings.gpsAccuracy}
        onSelect={(gpsAccuracy) => update({ gpsAccuracy })}
        onClose={() => setSheet(null)}
      />
      <ChoiceSheet
        visible={sheet === 'splits'}
        title="Distance splits"
        choices={splits}
        selected={settings.splitAnnouncements}
        onSelect={(splitAnnouncements) => update({ splitAnnouncements })}
        onClose={() => setSheet(null)}
      />
    </Screen>
  );
}
