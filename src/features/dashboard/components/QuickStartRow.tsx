import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/ui';
import { WORKOUT_MODE_META, type WorkoutMode } from '@/features/workout/workoutModes';
import { useTheme } from '@/theme/ThemeProvider';

const QUICK_STARTS: { mode: WorkoutMode; label: string }[] = [
  { mode: 'run', label: 'Run' },
  { mode: 'intervals', label: 'Workout' },
  { mode: 'skipping', label: 'Skipping' },
];

export function QuickStartRow() {
  const { colors, spacing, radius } = useTheme();

  return (
    <View style={{ flexDirection: 'row', gap: spacing.md }}>
      {QUICK_STARTS.map(({ mode, label }) => {
        const meta = WORKOUT_MODE_META[mode];
        const accent = colors[meta.color];
        return (
          <Pressable
            key={mode}
            onPress={() => router.push({ pathname: '/workout/[mode]', params: { mode } })}
            accessibilityRole="button"
            accessibilityLabel={`Quick start ${meta.title}`}
            style={({ pressed }) => ({
              flex: 1,
              backgroundColor: colors.surface,
              borderRadius: radius.lg,
              borderWidth: 1,
              borderColor: colors.border,
              paddingVertical: spacing.lg,
              alignItems: 'center',
              gap: spacing.sm,
              opacity: pressed ? 0.85 : 1,
              transform: [{ scale: pressed ? 0.97 : 1 }],
            })}
          >
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: radius.pill,
                backgroundColor: accent,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name={meta.icon} size={24} color={colors.onPrimary} />
            </View>
            <AppText variant="subheading">{label}</AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
