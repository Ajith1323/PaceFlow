import { Alert, Pressable, View } from 'react-native';

import { AppText, Button, Card, Screen, SectionHeader } from '@/components/ui';
import { isCloudSyncConfigured } from '@/config/env';
import { useActivityStore } from '@/data/stores/activityStore';
import { useProfileStore } from '@/data/stores/profileStore';
import { useSettingsStore } from '@/data/stores/settingsStore';
import type { ThemePreference, UnitSystem } from '@/domain/models/settings';
import { generateSampleActivities } from '@/lib/devSampleData';
import { useTheme } from '@/theme/ThemeProvider';

function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  const { colors, spacing, radius } = useTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      <AppText variant="caption" color="textSubtle">
        {label}
      </AppText>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        style={{ flexDirection: 'row', backgroundColor: colors.surfaceRaised, borderRadius: radius.pill, padding: 4 }}
      >
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={{
                flex: 1,
                paddingVertical: spacing.sm,
                borderRadius: radius.pill,
                alignItems: 'center',
                backgroundColor: selected ? colors.primary : 'transparent',
              }}
            >
              <AppText variant="caption" style={{ color: selected ? colors.onPrimary : colors.textMuted }}>
                {o.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Phase 1 profile: theme and units. The full profile editor and settings arrive in Phase 2. */
export default function ProfileScreen() {
  const { spacing } = useTheme();
  const profile = useProfileStore((s) => s.profile);
  const settings = useSettingsStore((s) => s.settings);
  const updateSettings = useSettingsStore((s) => s.update);
  const { add, clearAll, activities } = useActivityStore();

  const loadSamples = async () => {
    for (const a of generateSampleActivities(Date.now(), profile.weightKg)) await add(a);
  };

  const confirmDelete = () =>
    Alert.alert('Delete all activities?', 'This permanently removes every activity stored on this device.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void clearAll() },
    ]);

  return (
    <Screen>
      <AppText variant="title">Profile</AppText>

      <Card>
        <AppText variant="heading">{profile.displayName}</AppText>
        <AppText variant="caption" color="textSubtle">
          Profile details (age, weight, height, fitness level) can be edited in Phase 2. They are optional and only
          used to improve calorie estimates.
        </AppText>
      </Card>

      <SectionHeader title="Preferences" />
      <Card style={{ gap: spacing.lg }}>
        <Segmented<ThemePreference>
          label="Theme"
          value={settings.theme}
          onChange={(theme) => updateSettings({ theme })}
          options={[
            { value: 'system', label: 'System' },
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
        />
        <Segmented<UnitSystem>
          label="Units"
          value={settings.units}
          onChange={(units) => updateSettings({ units })}
          options={[
            { value: 'metric', label: 'Metric (km)' },
            { value: 'imperial', label: 'Imperial (mi)' },
          ]}
        />
      </Card>

      <SectionHeader title="Data & privacy" />
      <Card style={{ gap: spacing.md }}>
        <AppText variant="caption" color="textSubtle">
          Mode: {settings.cloudSyncEnabled && isCloudSyncConfigured ? 'Cloud sync' : 'Local only'}. Nothing leaves
          this device unless you enable cloud sync.
        </AppText>
        {__DEV__ && (
          <Button label="Load sample activities (dev)" icon="flask" variant="secondary" onPress={loadSamples} />
        )}
        <Button
          label="Delete all activities"
          icon="trash"
          variant="danger"
          disabled={activities.length === 0}
          onPress={confirmDelete}
        />
      </Card>
    </Screen>
  );
}
