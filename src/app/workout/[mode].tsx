import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { AppText, Button, Card, Screen } from '@/components/ui';
import { isWorkoutMode, WORKOUT_MODE_META } from '@/features/workout/workoutModes';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Entry point for every workout session. Phase 1 shows a placeholder; the interval
 * engine (Phase 3), GPS tracker (Phase 4) and other modes (Phase 5) plug in here.
 */
export default function WorkoutScreen() {
  const { mode } = useLocalSearchParams<{ mode: string }>();
  const { colors, spacing, radius } = useTheme();

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!isWorkoutMode(mode)) {
    return (
      <Screen scroll={false} contentStyle={{ justifyContent: 'center', gap: spacing.lg }}>
        <AppText variant="heading" align="center">
          Unknown workout type
        </AppText>
        <Button label="Back" onPress={close} variant="secondary" />
      </Screen>
    );
  }

  const meta = WORKOUT_MODE_META[mode];
  const accent = colors[meta.color];

  return (
    <Screen scroll={false} contentStyle={{ justifyContent: 'space-between' }}>
      <View style={{ alignItems: 'flex-end' }}>
        <Button label="Close" icon="close" variant="ghost" onPress={close} />
      </View>

      <View style={{ alignItems: 'center', gap: spacing.lg }}>
        <View
          style={{
            width: 96,
            height: 96,
            borderRadius: radius.pill,
            backgroundColor: colors.surfaceRaised,
            borderWidth: 2,
            borderColor: accent,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name={meta.icon} size={44} color={accent} />
        </View>
        <AppText variant="title" align="center">
          {meta.title}
        </AppText>
        <AppText color="textSubtle" align="center">
          {meta.description}
        </AppText>
        <Card style={{ alignSelf: 'stretch' }}>
          <AppText variant="subheading">Coming in Phase {meta.phase}</AppText>
          <AppText color="textSubtle" style={{ marginTop: spacing.xs }}>
            The navigation and design system are ready. The live session screen for this mode is built in a later phase.
          </AppText>
        </Card>
      </View>

      <Button label="Back to dashboard" onPress={close} size="lg" variant="secondary" />
    </Screen>
  );
}
