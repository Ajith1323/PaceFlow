import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  ChoiceSheet,
  ListRow,
  RowGroup,
  Screen,
  ScreenHeader,
  Segmented,
  StepperRow,
  TextField,
  ToggleRow,
  type Choice,
} from '@/components/ui';
import { isPresetModified, useTemplateStore } from '@/data/stores/templateStore';
import { stepDuration } from '@/domain/calculations/durationSteps';
import { ACTIVITY_LABELS, formatDuration } from '@/domain/calculations/format';
import { ACTIVITY_TYPES, type ActivityType } from '@/domain/models/activity';
import {
  INTENSITY_LABELS,
  newCustomTemplate,
  TEMPLATE_LIMITS,
  workoutTemplateSchema,
  type Intensity,
  type WorkoutTemplate,
} from '@/domain/models/workoutTemplate';
import { buildTimeline } from '@/engines/interval/timeline';
import { TimelineBar } from '@/features/intervals/components/TimelineBar';
import { describeStructure } from '@/features/intervals/describe';
import { startIntervalWorkout } from '@/features/intervals/startWorkout';
import { createId } from '@/lib/id';
import { confirmAction } from '@/lib/confirm';
import { useTheme } from '@/theme/ThemeProvider';

type TextFieldKey = 'name' | 'exerciseName' | 'restName';
type Errors = Partial<Record<TextFieldKey, string>>;

const ACTIVITY_CHOICES: Choice<ActivityType>[] = ACTIVITY_TYPES.map((t) => ({ value: t, label: ACTIVITY_LABELS[t] }));
const INTENSITIES = (Object.keys(INTENSITY_LABELS) as Intensity[]).map((value) => ({ value, label: INTENSITY_LABELS[value] }));
const fmt = (sec: number) => (sec === 0 ? 'Off' : formatDuration(sec));

export default function EditIntervalWorkoutScreen() {
  const { spacing } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const templates = useTemplateStore((s) => s.templates);
  const { save, remove, duplicate, resetPreset } = useTemplateStore.getState();

  const existing = id ? templates.find((t) => t.id === id) : undefined;
  const isNew = !existing;
  const [original] = useState<WorkoutTemplate>(() => existing ?? newCustomTemplate(createId('tpl_'), Date.now()));
  const [draft, setDraft] = useState<WorkoutTemplate>(original);
  const [errors, setErrors] = useState<Errors>({});
  const [activitySheet, setActivitySheet] = useState(false);

  const timeline = useMemo(() => buildTimeline(draft), [draft]);
  const changed = JSON.stringify(draft) !== JSON.stringify(original);
  /** New workouts can be saved as-is; existing ones only once changed. */
  const canSave = isNew || changed;
  const presetModified = draft.presetKey ? isPresetModified(draft) : false;

  const set = <K extends keyof WorkoutTemplate>(key: K, value: WorkoutTemplate[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    if (key in errors) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const close = () => (router.canGoBack() ? router.back() : router.replace('/intervals'));

  const validate = (): WorkoutTemplate | null => {
    const parsed = workoutTemplateSchema.safeParse(draft);
    if (parsed.success) return parsed.data;
    const next: Errors = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (field === 'name') next.name = 'Enter a name (up to 40 characters)';
      if (field === 'exerciseName') next.exerciseName = 'Enter an exercise name';
      if (field === 'restName') next.restName = 'Enter a recovery name';
    }
    setErrors(next);
    if (Object.keys(next).length === 0) Alert.alert('Check your workout', parsed.error.issues[0]?.message ?? 'Invalid values');
    return null;
  };

  const onSave = (thenStart = false) => {
    const valid = validate();
    if (!valid) return;
    const r = save(valid);
    if (!r.ok) {
      Alert.alert('Could not save workout', r.errors.join('\n'));
      return;
    }
    close();
    if (thenStart) setTimeout(() => startIntervalWorkout(r.template), 50);
  };

  const onBack = () => {
    if (!changed) return close();
    confirmAction({
      title: 'Discard changes?',
      message: 'Your changes to this workout will be lost.',
      confirmLabel: 'Discard',
      cancelLabel: 'Keep editing',
      destructive: true,
      onConfirm: close,
    });
  };

  const onDelete = () =>
    confirmAction({
      title: 'Delete workout?',
      message: `"${draft.name}" will be removed. Past activities are kept.`,
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: () => {
        remove(draft.id);
        close();
      },
    });

  const onReset = () => {
    const key = draft.presetKey;
    if (!key) return;
    confirmAction({
      title: 'Reset preset?',
      message: `Restore "${original.name}" to its original settings.`,
      confirmLabel: 'Reset',
      destructive: true,
      onConfirm: () => {
        resetPreset(key);
        close();
      },
    });
  };

  const onDuplicate = () => {
    const copy = duplicate(draft.id);
    if (copy) router.replace({ pathname: '/intervals/edit', params: { id: copy.id } });
  };

  const L = TEMPLATE_LIMITS;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <ScreenHeader
          title={isNew ? 'New workout' : draft.presetKey ? 'Edit preset' : 'Edit workout'}
          onBack={onBack}
          right={<Button label="Save" onPress={() => onSave()} disabled={!canSave} />}
        />

        {/* Live summary */}
        <Card style={{ gap: spacing.md }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <AppText variant="overline" color="textSubtle">
              Total
            </AppText>
            <AppText variant="caption" color="textSubtle">
              {describeStructure(draft)}
            </AppText>
          </View>
          <AppText variant="metric" tabular accessibilityLabel={`Total duration ${formatDuration(timeline.totalMs / 1000)}`}>
            {formatDuration(timeline.totalMs / 1000)}
          </AppText>
          <TimelineBar timeline={timeline} height={14} />
        </Card>

        <Card style={{ gap: spacing.lg }}>
          <TextField
            label="Workout name"
            value={draft.name}
            onChangeText={(t) => set('name', t)}
            error={errors.name}
            maxLength={40}
            autoCapitalize="words"
          />
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <TextField
              flex={1}
              label="Exercise"
              value={draft.exerciseName}
              onChangeText={(t) => set('exerciseName', t)}
              error={errors.exerciseName}
              maxLength={30}
              autoCapitalize="words"
              placeholder="Run"
            />
            <TextField
              flex={1}
              label="Recovery"
              value={draft.restName}
              onChangeText={(t) => set('restName', t)}
              error={errors.restName}
              maxLength={30}
              autoCapitalize="words"
              placeholder="Walk"
            />
          </View>
        </Card>

        <RowGroup title="Timing">
          <StepperRow
            icon="flash"
            iconColor="intervals"
            label={draft.exerciseName.trim() || 'Exercise'}
            description="Each round"
            value={draft.workSec}
            min={L.workSec.min}
            max={L.workSec.max}
            step={stepDuration}
            format={fmt}
            onChange={(v) => set('workSec', v)}
          />
          <StepperRow
            icon="leaf"
            iconColor="success"
            label={draft.restName.trim() || 'Recovery'}
            description="After each round"
            value={draft.restSec}
            min={L.restSec.min}
            max={L.restSec.max}
            step={stepDuration}
            format={fmt}
            onChange={(v) => set('restSec', v)}
          />
          <StepperRow
            icon="repeat"
            label="Rounds"
            value={draft.rounds}
            min={L.rounds.min}
            max={L.rounds.max}
            onChange={(v) => set('rounds', v)}
          />
          <StepperRow
            icon="sunny"
            iconColor="cycling"
            label="Warm-up"
            value={draft.warmupSec}
            min={L.warmupSec.min}
            max={L.warmupSec.max}
            step={stepDuration}
            format={fmt}
            onChange={(v) => set('warmupSec', v)}
          />
          <StepperRow
            icon="snow"
            iconColor="cycling"
            label="Cool-down"
            value={draft.cooldownSec}
            min={L.cooldownSec.min}
            max={L.cooldownSec.max}
            step={stepDuration}
            format={fmt}
            onChange={(v) => set('cooldownSec', v)}
          />
        </RowGroup>

        <RowGroup title="Effort" footer="Intensity and activity type are used for calorie estimates and your history.">
          <View style={{ paddingVertical: spacing.md }}>
            <Segmented<Intensity> label="Intensity" value={draft.intensity} options={INTENSITIES} onChange={(v) => set('intensity', v)} />
          </View>
          <ListRow
            icon="fitness"
            label="Save as"
            value={ACTIVITY_LABELS[draft.activityType]}
            onPress={() => setActivitySheet(true)}
          />
        </RowGroup>

        <RowGroup title="Cues" footer="Also controlled by Voice coach and Vibration in Settings.">
          <ToggleRow icon="volume-high" label="Voice announcements" value={draft.voice} onValueChange={(v) => set('voice', v)} />
          <ToggleRow icon="phone-portrait" label="Vibration alerts" value={draft.vibration} onValueChange={(v) => set('vibration', v)} />
        </RowGroup>

        <Button label="Save and start" icon="play" size="lg" onPress={() => onSave(true)} />

        {!isNew && (
          <RowGroup>
            <ListRow icon="copy" label="Duplicate" description="Make a custom copy to edit" onPress={onDuplicate} />
            {draft.presetKey ? (
              <ListRow
                icon="refresh"
                label="Reset to default"
                onPress={onReset}
                disabled={!presetModified && !isPresetModified(original)}
                destructive
              />
            ) : (
              <ListRow icon="trash" label="Delete workout" onPress={onDelete} destructive />
            )}
          </RowGroup>
        )}

        <ChoiceSheet
          visible={activitySheet}
          title="Save workout as"
          choices={ACTIVITY_CHOICES}
          selected={draft.activityType}
          onSelect={(v) => set('activityType', v)}
          onClose={() => setActivitySheet(false)}
        />
      </Screen>
    </KeyboardAvoidingView>
  );
}
