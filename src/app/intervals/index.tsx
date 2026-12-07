import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText, Button, Card, EmptyState, Screen, ScreenHeader, SectionHeader } from '@/components/ui';
import { isPresetModified, useTemplateStore } from '@/data/stores/templateStore';
import { formatDuration } from '@/domain/calculations/format';
import { INTENSITY_LABELS, type WorkoutTemplate } from '@/domain/models/workoutTemplate';
import { buildTimeline } from '@/engines/interval/timeline';
import { ActiveWorkoutBanner } from '@/features/intervals/components/ActiveWorkoutBanner';
import { TimelineBar } from '@/features/intervals/components/TimelineBar';
import { describeStructure } from '@/features/intervals/describe';
import { startIntervalWorkout } from '@/features/intervals/startWorkout';
import { useTheme } from '@/theme/ThemeProvider';

function TemplateCard({ template }: { template: WorkoutTemplate }) {
  const { colors, spacing, radius } = useTheme();
  const timeline = buildTimeline(template);
  const modified = isPresetModified(template);
  const extras = [
    template.warmupSec > 0 ? `${formatDuration(template.warmupSec)} warm-up` : null,
    template.cooldownSec > 0 ? `${formatDuration(template.cooldownSec)} cool-down` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Card style={{ gap: spacing.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' }}>
            <AppText variant="heading">{template.name}</AppText>
            {modified && (
              <View style={{ backgroundColor: colors.surfaceMuted, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 2 }}>
                <AppText variant="caption" color="textSubtle">
                  Edited
                </AppText>
              </View>
            )}
          </View>
          <AppText variant="subheading" color="textMuted">
            {describeStructure(template)}
          </AppText>
          <AppText variant="caption" color="textSubtle">
            {[extras, `${INTENSITY_LABELS[template.intensity]} intensity`].filter(Boolean).join(' · ')}
          </AppText>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <AppText variant="heading" tabular>
            {formatDuration(timeline.totalMs / 1000)}
          </AppText>
          <AppText variant="caption" color="textSubtle">
            total
          </AppText>
        </View>
      </View>

      <TimelineBar timeline={timeline} />

      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <Button label="Start" icon="play" onPress={() => startIntervalWorkout(template)} style={{ flex: 1 }} />
        <Pressable
          onPress={() => router.push({ pathname: '/intervals/edit', params: { id: template.id } })}
          accessibilityRole="button"
          accessibilityLabel={`Edit ${template.name}`}
          style={({ pressed }) => ({
            width: 46,
            height: 46,
            borderRadius: radius.pill,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.surfaceRaised,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Ionicons name="create-outline" size={20} color={colors.text} />
        </Pressable>
      </View>
    </Card>
  );
}

export default function IntervalWorkoutsScreen() {
  const { spacing } = useTheme();
  const templates = useTemplateStore((s) => s.templates);
  const presets = templates.filter((t) => t.presetKey);
  const custom = templates.filter((t) => !t.presetKey);

  return (
    <Screen>
      <ScreenHeader
        title="Interval training"
        right={<Button label="New" icon="add" size="md" variant="secondary" onPress={() => router.push('/intervals/edit')} />}
      />

      <ActiveWorkoutBanner />

      <SectionHeader title="My workouts" />
      {custom.length === 0 ? (
        <Card>
          <EmptyState
            icon="construct-outline"
            title="Build your own"
            message="Set your own exercise, recovery, rounds, warm-up and cool-down."
            action={<Button label="Create workout" icon="add" onPress={() => router.push('/intervals/edit')} />}
          />
        </Card>
      ) : (
        custom.map((t) => <TemplateCard key={t.id} template={t} />)
      )}

      <View style={{ gap: spacing.xs }}>
        <SectionHeader title="Presets" />
        <AppText variant="caption" color="textSubtle">
          Tap the pencil to adjust any preset. You can always reset it to its original settings.
        </AppText>
      </View>
      {presets.map((t) => (
        <TemplateCard key={t.id} template={t} />
      ))}
    </Screen>
  );
}
