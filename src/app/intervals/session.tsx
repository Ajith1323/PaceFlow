import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, Button, Card, StatTile, TextField } from '@/components/ui';
import { useActivityStore } from '@/data/stores/activityStore';
import { useIntervalSessionStore, type IntervalSession } from '@/data/stores/intervalSessionStore';
import { useProfileStore } from '@/data/stores/profileStore';
import { formatDuration, formatDurationShort } from '@/domain/calculations/format';
import type { Snapshot } from '@/engines/interval/engine';
import { buildIntervalActivity, summarizeWorkout } from '@/engines/interval/summary';
import { ProgressRing } from '@/features/intervals/components/ProgressRing';
import { TimelineBar } from '@/features/intervals/components/TimelineBar';
import { SEGMENT_COLOR, SEGMENT_TITLE } from '@/features/intervals/segmentStyle';
import { useIntervalSession } from '@/features/intervals/useIntervalSession';
import { createId } from '@/lib/id';
import { confirmAction } from '@/lib/confirm';
import { useTheme } from '@/theme/ThemeProvider';

const minimize = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function IntervalSessionScreen() {
  const { colors } = useTheme();
  const { session, snap, now, pause, resume, skip, end } = useIntervalSession();

  // Hardware back minimises the workout; it keeps running and stays reachable from Home.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      minimize();
      return true;
    });
    return () => sub.remove();
  }, []);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      {!session || !snap ? (
        <NoSession />
      ) : snap.phase === 'finished' ? (
        <FinishedView session={session} now={now} />
      ) : (
        <ActiveView
          session={session}
          snap={snap}
          onPause={() => pause()}
          onResume={() => resume()}
          onSkip={skip}
          onEnd={() =>
            confirmAction({
              title: 'End workout?',
              message: 'You can save what you have done so far.',
              confirmLabel: 'End workout',
              cancelLabel: 'Keep going',
              destructive: true,
              onConfirm: end,
            })
          }
        />
      )}
    </SafeAreaView>
  );
}

function NoSession() {
  const { spacing } = useTheme();
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: spacing.xl, gap: spacing.lg }}>
      <AppText variant="heading" align="center">
        No workout in progress
      </AppText>
      <Button label="Choose a workout" onPress={() => router.replace('/intervals')} />
    </View>
  );
}

function ActiveView({
  session,
  snap,
  onPause,
  onResume,
  onSkip,
  onEnd,
}: {
  session: IntervalSession;
  snap: Snapshot;
  onPause: () => void;
  onResume: () => void;
  onSkip: () => void;
  onEnd: () => void;
}) {
  const { colors, spacing, radius } = useTheme();
  const { width, height } = useWindowDimensions();
  const ringSize = Math.min(width - spacing.xxxl * 2, height * 0.38, 320);

  const seg = snap.segment;
  const accent = seg ? colors[SEGMENT_COLOR[seg.kind]] : colors.primary;
  const isCountdown = snap.phase === 'countdown';
  const isPaused = snap.phase === 'paused';
  const remaining = isCountdown ? Math.ceil(snap.countdownMs / 1000) : snap.segmentRemainingMs / 1000;
  const roundText =
    seg?.round !== undefined ? `Round ${seg.round} of ${snap.totalRounds}` : seg?.kind === 'warmup' ? `${snap.totalRounds} rounds ahead` : 'Last stretch';

  return (
    <View style={{ flex: 1, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg }}>
      {/* Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 52 }}>
        <Pressable
          onPress={minimize}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Minimise workout. It keeps running."
          style={{ width: 40, height: 40, borderRadius: radius.pill, backgroundColor: colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="chevron-down" size={22} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <AppText variant="subheading" numberOfLines={1}>
            {session.template.name}
          </AppText>
          <AppText variant="caption" color="textSubtle" tabular>
            {formatDuration(snap.remainingMs / 1000)} remaining
          </AppText>
        </View>
      </View>

      <TimelineBar timeline={session.timeline} progress={snap.progress} height={8} />

      {/* Main display */}
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg }}>
        <View style={{ alignItems: 'center', gap: spacing.xs }} accessibilityLiveRegion="polite">
          <View style={{ backgroundColor: accent, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xxs }}>
            <AppText variant="overline" style={{ color: colors.onPrimary }}>
              {isCountdown ? 'Get ready' : isPaused ? 'Paused' : seg ? SEGMENT_TITLE[seg.kind] : ''}
            </AppText>
          </View>
          <AppText variant="title" align="center" numberOfLines={1}>
            {isCountdown ? (seg?.label ?? 'Starting') : (seg?.label ?? '')}
          </AppText>
        </View>

        <ProgressRing size={ringSize} progress={isCountdown ? 1 : 1 - snap.segmentProgress} color={accent}>
          <AppText
            variant="metricXL"
            tabular
            style={{ fontSize: ringSize * 0.24, lineHeight: ringSize * 0.28, opacity: isPaused ? 0.5 : 1 }}
            accessibilityLabel={isCountdown ? `Starting in ${remaining}` : `${formatDuration(remaining)} left in ${seg?.label ?? 'segment'}`}
          >
            {isCountdown ? String(remaining) : formatDuration(remaining)}
          </AppText>
          {!isCountdown && (
            <AppText variant="subheading" color="textSubtle">
              {roundText}
            </AppText>
          )}
        </ProgressRing>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 24 }}>
          {snap.nextSegment && !isCountdown && (
            <>
              <AppText variant="body" color="textSubtle">
                Next
              </AppText>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors[SEGMENT_COLOR[snap.nextSegment.kind]] }} />
              <AppText variant="subheading">
                {snap.nextSegment.label} · {formatDuration(snap.nextSegment.durationMs / 1000)}
              </AppText>
            </>
          )}
          {!snap.nextSegment && !isCountdown && (
            <AppText variant="subheading" color="textSubtle">
              Final interval
            </AppText>
          )}
        </View>
      </View>

      {/* Stats */}
      <Card style={{ flexDirection: 'row', gap: spacing.md, marginBottom: spacing.lg }}>
        <StatTile label="Elapsed" value={formatDuration(snap.elapsedMs / 1000)} />
        <StatTile label="Rounds" value={`${snap.roundsCompleted}/${snap.totalRounds}`} />
        <StatTile label="Left" value={String(Math.max(0, snap.totalRounds - snap.roundsCompleted))} unit="rounds" />
      </Card>

      {/* Controls */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly' }}>
        <ControlButton icon="stop" label="End" onPress={onEnd} tone="danger" />
        <Pressable
          onPress={isPaused ? onResume : onPause}
          accessibilityRole="button"
          accessibilityLabel={isPaused ? 'Resume workout' : 'Pause workout'}
          style={({ pressed }) => ({
            width: 88,
            height: 88,
            borderRadius: 44,
            backgroundColor: colors.primary,
            alignItems: 'center',
            justifyContent: 'center',
            transform: [{ scale: pressed ? 0.94 : 1 }],
          })}
        >
          <Ionicons name={isPaused ? 'play' : 'pause'} size={40} color={colors.onPrimary} style={isPaused ? { marginLeft: 4 } : undefined} />
        </Pressable>
        <ControlButton icon="play-skip-forward" label={isCountdown ? 'Start now' : 'Skip'} onPress={onSkip} />
      </View>
    </View>
  );
}

function ControlButton({
  icon,
  label,
  onPress,
  tone = 'default',
}: {
  icon: 'stop' | 'play-skip-forward';
  label: string;
  onPress: () => void;
  tone?: 'default' | 'danger';
}) {
  const { colors, spacing } = useTheme();
  const color = tone === 'danger' ? colors.danger : colors.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => ({ alignItems: 'center', gap: spacing.xs, opacity: pressed ? 0.6 : 1, minWidth: 72 })}
    >
      <View
        style={{
          width: 60,
          height: 60,
          borderRadius: 30,
          backgroundColor: colors.surfaceRaised,
          borderWidth: 1,
          borderColor: colors.border,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name={icon} size={26} color={color} />
      </View>
      <AppText variant="caption" style={{ color }}>
        {label}
      </AppText>
    </Pressable>
  );
}

function FinishedView({ session, now }: { session: IntervalSession; now: number }) {
  const { colors, spacing, radius } = useTheme();
  const weightKg = useProfileStore((s) => s.profile.weightKg);
  const addActivity = useActivityStore((s) => s.add);
  const clear = useIntervalSessionStore((s) => s.clear);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const summary = useMemo(
    () => summarizeWorkout({ template: session.template, timeline: session.timeline, engine: session.engine, now, weightKg }),
    // The finished state is frozen, so it doesn't need to recompute every tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [session, weightKg],
  );
  const completed = !summary.endedEarly;

  const goHome = () => {
    clear();
    // Return to the existing Home screen rather than stacking a new one.
    router.dismissTo('/');
  };

  const onSave = async () => {
    setSaving(true);
    try {
      await addActivity(
        buildIntervalActivity({
          id: createId('act_'),
          template: session.template,
          timeline: session.timeline,
          engine: session.engine,
          now: Date.now(),
          weightKg,
          notes,
        }),
      );
      goHome();
    } catch (e) {
      setSaving(false);
      Alert.alert('Could not save workout', e instanceof Error ? e.message : 'Please try again.');
    }
  };

  const onDiscard = () =>
    confirmAction({ title: 'Discard workout?', message: 'This workout will not be saved.', confirmLabel: 'Discard', destructive: true, onConfirm: goHome });

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, flexGrow: 1, justifyContent: 'center' }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', gap: spacing.md }}>
          <View
            style={{
              width: 88,
              height: 88,
              borderRadius: radius.pill,
              backgroundColor: completed ? colors.success : colors.surfaceMuted,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name={completed ? 'trophy' : 'flag'} size={40} color={completed ? colors.onPrimary : colors.text} />
          </View>
          <AppText variant="title" align="center" accessibilityRole="header">
            {completed ? 'Workout complete!' : 'Workout ended'}
          </AppText>
          <AppText color="textSubtle" align="center">
            {session.template.name}
          </AppText>
        </View>

        <Card style={{ gap: spacing.lg }}>
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <StatTile icon="time" label="Duration" value={formatDurationShort(summary.durationSec)} />
            <StatTile icon="repeat" label="Rounds" value={`${summary.roundsCompleted}/${summary.totalRounds}`} />
            <StatTile icon="flame" accent={colors.danger} label="Calories" value={String(summary.caloriesKcal)} unit="kcal" />
          </View>
          <TimelineBar
            timeline={session.timeline}
            progress={session.timeline.totalMs > 0 ? (session.engine.finalPositionMs ?? 0) / session.timeline.totalMs : 0}
            height={8}
          />
          <AppText variant="caption" color="textSubtle">
            Work {formatDurationShort(summary.msByKind.work / 1000)} · Recovery {formatDurationShort(summary.msByKind.rest / 1000)}
            {weightKg === undefined ? ' · Calories use a 70 kg default' : ''}
          </AppText>
        </Card>

        <TextField
          label="Notes (optional)"
          value={notes}
          onChangeText={setNotes}
          placeholder="How did it feel?"
          multiline
          maxLength={2000}
        />

        <Button label="Save workout" icon="checkmark" size="lg" onPress={() => void onSave()} loading={saving} />
        <Button label="Discard" variant="ghost" onPress={onDiscard} disabled={saving} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
