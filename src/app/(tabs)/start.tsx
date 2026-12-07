import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';

import { AppText, Card, Screen, SectionHeader } from '@/components/ui';
import { openWorkoutMode, WORKOUT_MODE_META, type WorkoutMode } from '@/features/workout/workoutModes';
import { ActiveWorkoutBanner } from '@/features/intervals/components/ActiveWorkoutBanner';
import { ActiveRunBanner } from '@/features/run/components/ActiveRunBanner';
import { useTheme } from '@/theme/ThemeProvider';

const FEATURED: WorkoutMode[] = ['run', 'intervals', 'skipping'];
const MORE: WorkoutMode[] = ['walk', 'cycling', 'indoor_run', 'cardio'];

function ModeCard({ mode, large }: { mode: WorkoutMode; large?: boolean }) {
  const { colors, spacing, radius } = useTheme();
  const meta = WORKOUT_MODE_META[mode];
  const accent = colors[meta.color];

  return (
    <Card
      onPress={() => openWorkoutMode(mode)}
      accessibilityLabel={`Start ${meta.title}. ${meta.description}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg, paddingVertical: large ? spacing.xl : spacing.lg }}
    >
      <View
        style={{
          width: large ? 56 : 44,
          height: large ? 56 : 44,
          borderRadius: radius.pill,
          backgroundColor: large ? accent : colors.surfaceRaised,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name={meta.icon} size={large ? 28 : 22} color={large ? colors.onPrimary : accent} />
      </View>
      <View style={{ flex: 1 }}>
        <AppText variant={large ? 'heading' : 'subheading'}>{meta.title}</AppText>
        <AppText variant="caption" color="textSubtle">
          {meta.description}
        </AppText>
      </View>
      {meta.usesGps && <Ionicons name="location" size={16} color={colors.textSubtle} accessibilityLabel="Uses GPS" />}
      <Ionicons name="chevron-forward" size={20} color={colors.textSubtle} />
    </Card>
  );
}

export default function StartScreen() {
  const { spacing } = useTheme();
  return (
    <Screen>
      <View style={{ gap: spacing.xs }}>
        <AppText variant="title">Start a workout</AppText>
        <AppText color="textSubtle">
          Pick an activity to begin.
        </AppText>
      </View>

      <ActiveRunBanner />
      <ActiveWorkoutBanner />

      {FEATURED.map((m) => (
        <ModeCard key={m} mode={m} large />
      ))}

      <SectionHeader title="More activities" />
      {MORE.map((m) => (
        <ModeCard key={m} mode={m} />
      ))}
    </Screen>
  );
}
