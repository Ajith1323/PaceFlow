import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, View } from 'react-native';

import { AppText, Button, Card, ListRow, RowGroup, Screen, StatTile } from '@/components/ui';
import { useActivityStore } from '@/data/stores/activityStore';
import { useProfileStore } from '@/data/stores/profileStore';
import { useSettingsStore } from '@/data/stores/settingsStore';
import {
  ACTIVITY_LABELS,
  distanceUnit,
  formatDistance,
  formatDurationShort,
  formatHeight,
  formatWeight,
} from '@/domain/calculations/format';
import { sumTotals } from '@/domain/calculations/stats';
import { FITNESS_LEVEL_LABELS } from '@/domain/models/profile';
import { generateSampleActivities } from '@/lib/devSampleData';
import { useTheme } from '@/theme/ThemeProvider';

export default function ProfileScreen() {
  const { colors, spacing, radius } = useTheme();
  const profile = useProfileStore((s) => s.profile);
  const settings = useSettingsStore((s) => s.settings);
  const activities = useActivityStore((s) => s.activities);
  const add = useActivityStore((s) => s.add);
  const [seeding, setSeeding] = useState(false);

  const lifetime = useMemo(() => sumTotals(activities), [activities]);
  const hasBodyDetails = profile.age !== undefined || profile.weightKg !== undefined || profile.heightCm !== undefined;

  const loadSamples = async () => {
    setSeeding(true);
    try {
      for (const a of generateSampleActivities(Date.now(), profile.weightKg)) await add(a);
    } catch (e) {
      Alert.alert('Could not add samples', e instanceof Error ? e.message : String(e));
    } finally {
      setSeeding(false);
    }
  };

  return (
    <Screen>
      <AppText variant="title">Profile</AppText>

      {/* Identity */}
      <Card style={{ alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl }}>
        <View
          style={{
            width: 84,
            height: 84,
            borderRadius: radius.pill,
            backgroundColor: colors.primary,
            alignItems: 'center',
            justifyContent: 'center',
          }}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <AppText variant="metric" style={{ color: colors.onPrimary }}>
            {profile.displayName.charAt(0).toUpperCase()}
          </AppText>
        </View>
        <View style={{ alignItems: 'center', gap: spacing.xs }}>
          <AppText variant="heading">{profile.displayName}</AppText>
          <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap', justifyContent: 'center' }}>
            {profile.fitnessLevel && <Chip icon="trophy" label={FITNESS_LEVEL_LABELS[profile.fitnessLevel]} />}
            <Chip icon="star" label={ACTIVITY_LABELS[settings.preferredActivity]} />
          </View>
        </View>
        <Button label="Edit profile" icon="create-outline" variant="secondary" onPress={() => router.push('/profile/edit')} />
      </Card>

      {/* Lifetime totals */}
      <Card>
        <AppText variant="overline" color="textSubtle">
          All time
        </AppText>
        <View style={{ flexDirection: 'row', marginTop: spacing.md, gap: spacing.md }}>
          <StatTile label="Workouts" value={String(lifetime.count)} />
          <StatTile
            label="Distance"
            value={formatDistance(lifetime.distanceM, settings.units)}
            unit={distanceUnit(settings.units)}
          />
          <StatTile label="Time" value={formatDurationShort(lifetime.durationSec)} />
        </View>
      </Card>

      {/* Body details */}
      <RowGroup
        title="Body details"
        footer={
          profile.weightKg === undefined
            ? 'Calories are estimated with a 70 kg default until you add your weight.'
            : 'Used only on this device to estimate calories.'
        }
      >
        {hasBodyDetails ? (
          [
            <ListRow key="age" icon="person" label="Age" value={profile.age !== undefined ? `${profile.age}` : '—'} />,
            <ListRow
              key="weight"
              icon="barbell"
              label="Weight"
              value={profile.weightKg !== undefined ? formatWeight(profile.weightKg, settings.units) : '—'}
            />,
            <ListRow
              key="height"
              icon="resize"
              label="Height"
              value={profile.heightCm !== undefined ? formatHeight(profile.heightCm, settings.units) : '—'}
            />,
          ]
        ) : (
          <ListRow
            icon="add-circle"
            label="Add body details"
            description="For more accurate calorie estimates"
            onPress={() => router.push('/profile/edit')}
          />
        )}
      </RowGroup>

      <RowGroup>
        <ListRow icon="settings" label="Settings" description="Units, voice, GPS, notifications" onPress={() => router.push('/settings')} />
        <ListRow icon="shield-checkmark" label="Data & privacy" description="Export, backup and delete" onPress={() => router.push('/settings')} />
      </RowGroup>

      {__DEV__ && (
        <Button
          label="Load sample activities (dev)"
          icon="flask"
          variant="ghost"
          loading={seeding}
          onPress={() => void loadSamples()}
        />
      )}
    </Screen>
  );
}

function Chip({ icon, label }: { icon: 'trophy' | 'star'; label: string }) {
  const { colors, spacing, radius } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        backgroundColor: colors.surfaceMuted,
        borderRadius: radius.pill,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs,
      }}
    >
      <Ionicons name={icon} size={12} color={colors.primaryText} />
      <AppText variant="caption" color="textMuted">
        {label}
      </AppText>
    </View>
  );
}
