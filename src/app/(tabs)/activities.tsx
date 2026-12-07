import { router } from 'expo-router';
import { View } from 'react-native';

import { AppText, Button, Card, EmptyState, Screen } from '@/components/ui';
import { useActivityStore } from '@/data/stores/activityStore';
import { useSettingsStore } from '@/data/stores/settingsStore';
import { RecentActivityRow } from '@/features/dashboard/components/RecentActivityRow';
import { useTheme } from '@/theme/ThemeProvider';

/** Phase 1: a simple, real-data list. Filters and detail screens arrive in Phase 6. */
export default function ActivitiesScreen() {
  const { colors, spacing } = useTheme();
  const activities = useActivityStore((s) => s.activities);
  const units = useSettingsStore((s) => s.settings.units);
  const now = Date.now();

  return (
    <Screen>
      <AppText variant="title">Activities</AppText>
      <Card style={{ paddingVertical: spacing.sm }}>
        {activities.length === 0 ? (
          <EmptyState
            icon="list-outline"
            title="No activities yet"
            message="Every run, interval session and skipping workout you record is saved here."
            action={<Button label="Start a workout" icon="play" onPress={() => router.push('/start')} />}
          />
        ) : (
          activities.map((a, i) => (
            <View key={a.id} style={i > 0 ? { borderTopWidth: 1, borderTopColor: colors.border } : undefined}>
              <RecentActivityRow activity={a} units={units} now={now} />
            </View>
          ))
        )}
      </Card>
    </Screen>
  );
}
