import { View } from 'react-native';

import { AppText, Card, StatTile } from '@/components/ui';
import { distanceUnit, formatDistance, formatDurationShort } from '@/domain/calculations/format';
import type { Totals } from '@/domain/calculations/stats';
import type { UnitSystem } from '@/domain/models/settings';
import { useTheme } from '@/theme/ThemeProvider';

type Props = { today: Totals; units: UnitSystem };

export function TodaySummaryCard({ today, units }: Props) {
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
    </Card>
  );
}
