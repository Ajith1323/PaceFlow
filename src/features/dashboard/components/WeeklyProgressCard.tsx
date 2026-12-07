import { View } from 'react-native';

import { WeeklyBarChart } from '@/components/charts/WeeklyBarChart';
import { AppText, Card, ProgressBar, StatTile } from '@/components/ui';
import { distanceUnit, formatDistance, formatDurationShort } from '@/domain/calculations/format';
import { startOfDay, weeklyGoalProgress, type DayBucket, type Totals } from '@/domain/calculations/stats';
import type { UnitSystem } from '@/domain/models/settings';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  week: Totals;
  days: DayBucket[];
  now: number;
  units: UnitSystem;
  weeklyTarget: number;
};

export function WeeklyProgressCard({ week, days, now, units, weeklyTarget }: Props) {
  const { colors, spacing } = useTheme();
  const today = startOfDay(now);
  const goal = weeklyGoalProgress(week.count, weeklyTarget);

  const data = days.map((d) => ({
    label: d.label,
    value: d.durationSec / 60,
    active: d.dayStart === today,
  }));

  const a11y = days.map((d) => `${d.label}: ${Math.round(d.durationSec / 60)} minutes`).join(', ');

  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <AppText variant="overline" color="textSubtle">
          This week
        </AppText>
        <AppText variant="caption" color={goal.achieved ? 'success' : 'textSubtle'}>
          {goal.achieved ? 'Weekly goal reached' : `${goal.remaining} more to reach your goal`}
        </AppText>
      </View>

      <View style={{ marginTop: spacing.md, gap: spacing.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs }}>
          <AppText variant="metric" tabular>
            {week.count}
          </AppText>
          <AppText variant="subheading" color="textSubtle">
            / {weeklyTarget} workouts
          </AppText>
        </View>
        <ProgressBar
          progress={goal.ratio}
          color={goal.achieved ? colors.success : colors.primary}
          accessibilityLabel={`Weekly goal: ${week.count} of ${weeklyTarget} workouts`}
        />
      </View>

      <View style={{ flexDirection: 'row', marginTop: spacing.lg, gap: spacing.md }}>
        <StatTile label="Time" value={formatDurationShort(week.durationSec)} />
        <StatTile label="Distance" value={formatDistance(week.distanceM, units)} unit={distanceUnit(units)} />
        <StatTile label="Calories" value={String(Math.round(week.caloriesKcal))} unit="kcal" />
      </View>

      <View style={{ marginTop: spacing.lg }}>
        <WeeklyBarChart data={data} accessibilityLabel={`Minutes per day this week. ${a11y}`} />
      </View>
    </Card>
  );
}
