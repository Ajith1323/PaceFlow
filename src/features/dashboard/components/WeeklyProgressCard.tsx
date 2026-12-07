import { View } from 'react-native';

import { WeeklyBarChart } from '@/components/charts/WeeklyBarChart';
import { AppText, Card, StatTile } from '@/components/ui';
import { distanceUnit, formatDistance, formatDurationShort } from '@/domain/calculations/format';
import { startOfDay, type DayBucket, type Totals } from '@/domain/calculations/stats';
import type { UnitSystem } from '@/domain/models/settings';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  week: Totals;
  days: DayBucket[];
  now: number;
  units: UnitSystem;
};

export function WeeklyProgressCard({ week, days, now, units }: Props) {
  const { spacing } = useTheme();
  const today = startOfDay(now);

  const data = days.map((d) => ({
    label: d.label,
    value: d.durationSec / 60,
    active: d.dayStart === today,
  }));

  const a11y = days
    .map((d) => `${d.label}: ${Math.round(d.durationSec / 60)} minutes`)
    .join(', ');

  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <AppText variant="overline" color="textSubtle">
          This week
        </AppText>
        <AppText variant="caption" color="textSubtle">
          Minutes per day
        </AppText>
      </View>

      <View style={{ flexDirection: 'row', marginTop: spacing.md, gap: spacing.md }}>
        <StatTile label="Workouts" value={String(week.count)} />
        <StatTile label="Time" value={formatDurationShort(week.durationSec)} />
        <StatTile label="Distance" value={formatDistance(week.distanceM, units)} unit={distanceUnit(units)} />
      </View>

      <View style={{ marginTop: spacing.lg }}>
        <WeeklyBarChart data={data} accessibilityLabel={`Weekly activity. ${a11y}`} />
      </View>
    </Card>
  );
}
