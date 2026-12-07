import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';

import { AppText, Card } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

type Props = { streakDays: number };

function streakMessage(days: number): string {
  if (days === 0) return 'Complete a workout today to start a streak.';
  if (days === 1) return 'Great start. Train again tomorrow to keep it going.';
  if (days < 7) return 'Keep the momentum going.';
  return 'Outstanding consistency. Remember to schedule rest days.';
}

export function StreakCard({ streakDays }: Props) {
  const { colors, spacing, radius } = useTheme();
  const active = streakDays > 0;

  return (
    <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }}>
      <View
        style={{
          width: 52,
          height: 52,
          borderRadius: radius.pill,
          backgroundColor: active ? colors.skipping : colors.surfaceMuted,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name="flame" size={26} color={active ? colors.onPrimary : colors.textSubtle} />
      </View>
      <View style={{ flex: 1 }}>
        <AppText variant="heading" tabular>
          {streakDays} day{streakDays === 1 ? '' : 's'} streak
        </AppText>
        <AppText variant="caption" color="textSubtle">
          {streakMessage(streakDays)}
        </AppText>
      </View>
    </Card>
  );
}
