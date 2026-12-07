import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText, Card, StatTile } from '@/components/ui';
import { distanceUnit, formatDistance, formatDurationShort } from '@/domain/calculations/format';
import type { Totals } from '@/domain/calculations/stats';
import type { UnitSystem } from '@/domain/models/settings';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  today: Totals;
  units: UnitSystem;
  /** True when no weight is set and calories use the default estimate. */
  usingDefaultWeight: boolean;
};

export function TodaySummaryCard({ today, units, usingDefaultWeight }: Props) {
  const { colors, spacing } = useTheme();
  const workoutsLabel = today.count === 1 ? '1 workout' : `${today.count} workouts`;

  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <AppText variant="overline" color="textSubtle">
          Today
        </AppText>
        <AppText variant="caption" color={today.count > 0 ? 'primaryText' : 'textSubtle'}>
          {today.count > 0 ? workoutsLabel : 'No workouts yet'}
        </AppText>
      </View>

      <View style={{ flexDirection: 'row', marginTop: spacing.md, gap: spacing.md }}>
        <StatTile
          icon="navigate"
          label="Distance"
          value={formatDistance(today.distanceM, units)}
          unit={distanceUnit(units)}
        />
        <StatTile icon="time" label="Time" value={formatDurationShort(today.durationSec)} />
        <StatTile
          icon="flame"
          accent={colors.danger}
          label="Calories"
          value={String(Math.round(today.caloriesKcal))}
          unit="kcal"
        />
      </View>

      {usingDefaultWeight && (
        <Pressable
          onPress={() => router.push('/profile/edit')}
          accessibilityRole="button"
          accessibilityLabel="Add your weight for more accurate calorie estimates"
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.xs,
            marginTop: spacing.md,
            paddingTop: spacing.md,
            borderTopWidth: 1,
            borderTopColor: colors.border,
          }}
        >
          <Ionicons name="information-circle" size={16} color={colors.textSubtle} />
          <AppText variant="caption" color="textSubtle" style={{ flex: 1 }}>
            Calories are rough estimates.{' '}
            <AppText variant="caption" color="primaryText">
              Add your weight
            </AppText>
          </AppText>
          <Ionicons name="chevron-forward" size={14} color={colors.textSubtle} />
        </Pressable>
      )}
    </Card>
  );
}
