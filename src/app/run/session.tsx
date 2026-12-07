import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, Button, Card, StatTile, TextField } from '@/components/ui';
import { routeRepository } from '@/data/repositories';
import { useActivityStore } from '@/data/stores/activityStore';
import { useIntervalSessionStore } from '@/data/stores/intervalSessionStore';
import { useProfileStore } from '@/data/stores/profileStore';
import { useRunSessionStore, type RunSession } from '@/data/stores/runSessionStore';
import { useSettingsStore } from '@/data/stores/settingsStore';
import { distanceUnit, formatDistance, formatDuration, formatDurationShort, formatPace, paceUnit } from '@/domain/calculations/format';
import type { IntervalSummary } from '@/domain/models/activity';
import { buildRunActivity, runStats } from '@/engines/gps/runSummary';
import { computeSplits } from '@/engines/gps/splits';
import { buildIntervalActivity } from '@/engines/interval/summary';
import { GpsStatusPill } from '@/features/run/components/GpsStatusPill';
import { LinkedIntervalStrip } from '@/features/run/components/LinkedIntervalStrip';
import { RouteMap } from '@/features/run/components/RouteMap';
import { GPS_ACTIVITY_TITLE } from '@/features/run/runLabels';
import { useRunSession } from '@/features/run/useRunSession';
import { createId } from '@/lib/id';
import { confirmAction } from '@/lib/confirm';
import { useTheme } from '@/theme/ThemeProvider';

const minimize = () => (router.canGoBack() ? router.back() : router.replace('/'));
const M_PER_MILE = 1609.344;

export default function RunSessionScreen() {
  const { colors } = useTheme();
  const run = useRunSession();

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      minimize();
      return true;
    });
    return () => sub.remove();
  }, []);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'bottom']}>
      {!run.session || !run.view ? (
        <NoRun />
      ) : run.session.clock.status === 'finished' ? (
        <RunSummary session={run.session} />
      ) : (
        <LiveRun run={run} />
      )}
    </SafeAreaView>
  );
}

function NoRun() {
  const { spacing } = useTheme();
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: spacing.xl, gap: spacing.lg }}>
      <AppText variant="heading" align="center">
        No activity in progress
      </AppText>
      <Button label="Start one" onPress={() => router.replace('/run')} />
    </View>
  );
}

function LiveRun({ run }: { run: ReturnType<typeof useRunSession> }) {
  const { colors, spacing, radius, typography } = useTheme();
  const units = useSettingsStore((s) => s.settings.units);
  const session = run.session!;
  const view = run.view!;
  const paused = session.clock.status === 'paused';
  const counting = view.countdownSec > 0;
  const last = session.track.points.at(-1);
  const isRide = session.type === 'cycling';
  const speed = units === 'metric' ? view.speedMps * 3.6 : view.speedMps * 2.236936;

  const confirmFinish = () =>
    confirmAction({
      title: `Finish ${GPS_ACTIVITY_TITLE[session.type].toLowerCase()}?`,
      message: 'You can review and save it next.',
      confirmLabel: 'Finish',
      cancelLabel: 'Keep going',
      onConfirm: run.finish,
    });

  return (
    <View style={{ flex: 1 }}>
      {/* Map */}
      <View style={{ flex: 1, minHeight: 200 }}>
        <RouteMap points={session.track.points} current={last} follow style={{ flex: 1 }} />
        <View style={{ position: 'absolute', top: spacing.sm, left: spacing.sm, right: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Pressable
            onPress={minimize}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Minimise. Recording continues."
            style={{ width: 40, height: 40, borderRadius: radius.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border }}
          >
            <Ionicons name="chevron-down" size={22} color={colors.text} />
          </Pressable>
          <GpsStatusPill status={view.signal} />
          {view.autoPaused && (
            <View style={{ backgroundColor: colors.skipping, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
              <AppText variant="caption" style={{ color: colors.onPrimary, fontWeight: '700' }}>
                Auto-paused
              </AppText>
            </View>
          )}
        </View>
        {counting && (
          <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.45)' }}>
            <AppText variant="metricXL" style={{ color: '#fff', fontSize: 120, lineHeight: 130 }} accessibilityLabel={`Starting in ${view.countdownSec}`}>
              {view.countdownSec}
            </AppText>
            <Button label="Start now" variant="secondary" onPress={run.startNow} />
          </View>
        )}
      </View>

      {/* Metrics */}
      <View style={{ padding: spacing.lg, gap: spacing.md, backgroundColor: colors.background }}>
        <View style={{ alignItems: 'center' }} accessible accessibilityLabel={`Distance ${formatDistance(view.stats.distanceM, units)} ${distanceUnit(units)}`}>
          <AppText variant="metricXL" tabular style={{ fontSize: 64, lineHeight: 70, opacity: paused ? 0.5 : 1 }}>
            {formatDistance(view.stats.distanceM, units)}
          </AppText>
          <AppText variant="subheading" color="textSubtle">
            {units === 'metric' ? 'kilometres' : 'miles'}
            {paused ? ' · paused' : ''}
          </AppText>
        </View>

        <Card style={{ gap: spacing.md, paddingVertical: spacing.md }}>
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <StatTile icon="time" label="Time" value={formatDuration(view.stats.durationMs / 1000)} />
            {isRide ? (
              <StatTile icon="speedometer" label="Speed" value={speed.toFixed(1)} unit={units === 'metric' ? 'km/h' : 'mph'} />
            ) : (
              <StatTile icon="flash" label="Pace" value={formatPace(view.currentPace, units)} unit={paceUnit(units)} />
            )}
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            {isRide ? (
              <StatTile label="Avg speed" value={(units === 'metric' ? view.stats.avgSpeedMps * 3.6 : view.stats.avgSpeedMps * 2.236936).toFixed(1)} unit={units === 'metric' ? 'km/h' : 'mph'} />
            ) : (
              <StatTile label="Avg pace" value={formatPace(view.stats.avgPaceSecPerKm, units)} unit={paceUnit(units)} />
            )}
            {!isRide && <StatTile label="Speed" value={speed.toFixed(1)} unit={units === 'metric' ? 'km/h' : 'mph'} />}
            <StatTile icon="flame" accent={colors.danger} label="Calories" value={String(view.stats.caloriesKcal)} unit="kcal" />
          </View>
        </Card>

        <LinkedIntervalStrip />

        {run.tracking.error ? (
          <AppText variant="caption" color="danger" align="center">
            Location unavailable: {run.tracking.error}
          </AppText>
        ) : run.tracking.mode === 'foreground' ? (
          <AppText variant="caption" color="textSubtle" align="center">
            Keep PaceFlow open while recording.
          </AppText>
        ) : null}

        {/* Controls */}
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: spacing.xl }}>
          {paused && (
            <Pressable
              onPress={confirmFinish}
              accessibilityRole="button"
              accessibilityLabel="Finish"
              style={({ pressed }) => ({
                width: 76,
                height: 76,
                borderRadius: 38,
                backgroundColor: colors.danger,
                alignItems: 'center',
                justifyContent: 'center',
                transform: [{ scale: pressed ? 0.94 : 1 }],
              })}
            >
              <Ionicons name="stop" size={30} color={colors.onPrimary} />
            </Pressable>
          )}
          <Pressable
            onPress={paused ? run.resume : run.pause}
            disabled={counting}
            accessibilityRole="button"
            accessibilityLabel={paused ? 'Resume' : 'Pause'}
            style={({ pressed }) => ({
              width: 84,
              height: 84,
              borderRadius: 42,
              backgroundColor: colors.primary,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: counting ? 0.5 : 1,
              transform: [{ scale: pressed ? 0.94 : 1 }],
            })}
          >
            <Ionicons name={paused ? 'play' : 'pause'} size={38} color={colors.onPrimary} style={paused ? { marginLeft: 4 } : undefined} />
          </Pressable>
        </View>
        {!paused && !counting && (
          <AppText variant="caption" color="textSubtle" align="center" style={{ fontSize: typography.caption.fontSize - 1 }}>
            Pause to finish
          </AppText>
        )}
      </View>
    </View>
  );
}

function RunSummary({ session }: { session: RunSession }) {
  const { colors, spacing, radius } = useTheme();
  const units = useSettingsStore((s) => s.settings.units);
  const weightKg = useProfileStore((s) => s.profile.weightKg);
  const addActivity = useActivityStore((s) => s.add);
  const intervalSession = useIntervalSessionStore((s) => s.session);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const linked = intervalSession?.linkedToRun ? intervalSession : null;
  const stats = useMemo(
    () => runStats({ type: session.type, clock: session.clock, track: session.track, now: Date.now(), autoPause: session.autoPause, weightKg }),
    [session, weightKg],
  );
  const splits = useMemo(() => computeSplits(session.track.points, units === 'metric' ? 1000 : M_PER_MILE), [session.track.points, units]);
  const intervals: IntervalSummary | undefined = useMemo(
    () =>
      linked
        ? buildIntervalActivity({ id: 'x', template: linked.template, timeline: linked.timeline, engine: linked.engine, now: Date.now() }).intervals
        : undefined,
    [linked],
  );

  const done = () => {
    useRunSessionStore.getState().clear();
    if (linked) useIntervalSessionStore.getState().clear();
    router.dismissTo('/');
  };

  const onSave = async () => {
    setSaving(true);
    try {
      const id = createId('act_');
      const activity = buildRunActivity({
        id,
        type: session.type,
        clock: session.clock,
        track: session.track,
        now: Date.now(),
        autoPause: session.autoPause,
        weightKg,
        notes,
        title: linked ? `${GPS_ACTIVITY_TITLE[session.type]} · ${linked.template.name}` : undefined,
        intervals,
        workoutTemplateId: linked?.template.id,
      });
      await addActivity(activity);
      if (session.track.points.length > 0) await routeRepository.save(id, session.track.points);
      done();
    } catch (e) {
      setSaving(false);
      Alert.alert('Could not save', e instanceof Error ? e.message : 'Please try again.');
    }
  };

  const onDiscard = () =>
    confirmAction({ title: 'Discard activity?', message: 'This activity and its route will not be saved.', confirmLabel: 'Discard', destructive: true, onConfirm: done });

  const unitLabel = units === 'metric' ? 'km' : 'mi';
  const fastest = splits.filter((s) => !s.partial).reduce((m, s) => Math.min(m, s.paceSecPerKm), Infinity);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', gap: spacing.xs }}>
          <AppText variant="title" accessibilityRole="header">
            {GPS_ACTIVITY_TITLE[session.type]} complete
          </AppText>
          <AppText color="textSubtle">
            {new Date(session.clock.startedAt).toLocaleString(undefined, { weekday: 'long', hour: 'numeric', minute: '2-digit' })}
          </AppText>
        </View>

        {session.track.points.length > 1 ? (
          <RouteMap points={session.track.points} fitRoute style={{ height: 240, borderRadius: radius.lg }} />
        ) : (
          <Card>
            <AppText color="textSubtle" align="center">
              No route was recorded (GPS signal wasn't good enough).
            </AppText>
          </Card>
        )}

        <Card style={{ gap: spacing.lg }}>
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <StatTile icon="navigate" label="Distance" value={formatDistance(stats.distanceM, units)} unit={distanceUnit(units)} />
            <StatTile icon="time" label="Time" value={formatDuration(stats.durationMs / 1000)} />
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <StatTile label="Avg pace" value={formatPace(stats.avgPaceSecPerKm, units)} unit={paceUnit(units)} />
            <StatTile icon="flame" accent={colors.danger} label="Calories" value={String(stats.caloriesKcal)} unit="kcal" />
          </View>
          {session.autoPause && (
            <AppText variant="caption" color="textSubtle">
              Moving time (auto-pause on). Total time {formatDurationShort(stats.activeMs / 1000)}.
            </AppText>
          )}
        </Card>

        {intervals && (
          <Card style={{ gap: spacing.xs }}>
            <AppText variant="subheading">{intervals.templateName}</AppText>
            <AppText color="textSubtle">
              {intervals.roundsCompleted}/{intervals.totalRounds} rounds · {formatDuration(intervals.workSec)} {intervals.exerciseName} /{' '}
              {formatDuration(intervals.restSec)} {intervals.restName}
            </AppText>
          </Card>
        )}

        {splits.length > 0 && (
          <Card style={{ gap: spacing.sm }}>
            <AppText variant="subheading">Splits</AppText>
            {splits.map((s) => {
              const isFastest = !s.partial && s.paceSecPerKm === fastest && splits.length > 1;
              return (
                <View key={s.index} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                  <AppText variant="body" color="textSubtle" style={{ width: 64 }} tabular>
                    {s.partial ? `${formatDistance(s.distanceM, units)} ${unitLabel}` : `${unitLabel} ${s.index}`}
                  </AppText>
                  <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.chartTrack, overflow: 'hidden' }}>
                    <View
                      style={{
                        width: `${Math.min(100, (fastest / s.paceSecPerKm) * 100)}%`,
                        height: '100%',
                        backgroundColor: isFastest ? colors.success : colors.primary,
                      }}
                    />
                  </View>
                  <AppText variant="subheading" tabular style={{ width: 64, textAlign: 'right' }}>
                    {formatPace(s.paceSecPerKm, units)}
                  </AppText>
                </View>
              );
            })}
          </Card>
        )}

        <TextField label="Notes (optional)" value={notes} onChangeText={setNotes} placeholder="How did it feel?" multiline maxLength={2000} />
        <Button label="Save activity" icon="checkmark" size="lg" onPress={() => void onSave()} loading={saving} />
        <Button label="Discard" variant="ghost" onPress={onDiscard} disabled={saving} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
