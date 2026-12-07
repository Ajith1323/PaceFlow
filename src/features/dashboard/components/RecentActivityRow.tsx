import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';

import { ACTIVITY_VISUALS } from '@/components/ActivityVisual';
import { AppText } from '@/components/ui';
import {
  ACTIVITY_LABELS,
  distanceUnit,
  formatDistance,
  formatDurationShort,
  formatPace,
  paceUnit,
} from '@/domain/calculations/format';
import type { Activity } from '@/domain/models/activity';
import type { UnitSystem } from '@/domain/models/settings';
import { useTheme } from '@/theme/ThemeProvider';

type Props = { activity: Activity; units: UnitSystem; now: number };

function relativeDay(ts: number, now: number): string {
  const d = new Date(ts);
  const today = new Date(now);
  const yesterday = new Date(now);
  yesterday.setDate(today.getDate() - 1);
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  if (d.toDateString() === today.toDateString()) return `Today, ${time}`;
  if (d.toDateString() === yesterday.toDateString()) return `Yesterday, ${time}`;
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

export function RecentActivityRow({ activity, units, now }: Props) {
  const { colors, spacing, radius } = useTheme();
  const visual = ACTIVITY_VISUALS[activity.type];
  const title = activity.title ?? ACTIVITY_LABELS[activity.type];

  const primary =
    activity.distanceM !== undefined
      ? `${formatDistance(activity.distanceM, units)} ${distanceUnit(units)}`
      : formatDurationShort(activity.durationSec);
  const secondary =
    activity.avgPaceSecPerKm !== undefined
      ? `${formatPace(activity.avgPaceSecPerKm, units)} ${paceUnit(units)}`
      : activity.jumpCount !== undefined
        ? `${activity.jumpCount} jumps`
        : activity.intervals
          ? `${activity.intervals.roundsCompleted}/${activity.intervals.totalRounds} rounds`
          : `${Math.round(activity.caloriesKcal)} kcal`;

  return (
    <View
      accessible
      accessibilityLabel={`${title}, ${relativeDay(activity.startedAt, now)}, ${primary}, ${secondary}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm }}
    >
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: radius.md,
          backgroundColor: colors.surfaceRaised,
          borderWidth: 1,
          borderColor: colors.border,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name={visual.icon} size={22} color={colors[visual.color]} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <AppText variant="subheading" numberOfLines={1}>
          {title}
        </AppText>
        <AppText variant="caption" color="textSubtle">
          {relativeDay(activity.startedAt, now)}
        </AppText>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <AppText variant="subheading" tabular>
          {primary}
        </AppText>
        <AppText variant="caption" color="textSubtle" tabular>
          {secondary}
        </AppText>
      </View>
    </View>
  );
}
