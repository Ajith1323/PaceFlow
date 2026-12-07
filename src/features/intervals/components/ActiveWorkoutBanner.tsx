import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/ui';
import { useIntervalSessionStore } from '@/data/stores/intervalSessionStore';
import { formatDuration } from '@/domain/calculations/format';
import { snapshot } from '@/engines/interval/engine';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Shown on Home and the workout list while an interval workout is running in the
 * background of the app (e.g. after minimising it), so it's always one tap away.
 */
export function ActiveWorkoutBanner() {
  const { colors, spacing, radius } = useTheme();
  const session = useIntervalSessionStore((s) => s.session);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!session) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [session]);

  // Intervals inside a GPS activity are shown by the run banner instead.
  if (!session || session.linkedToRun) return null;
  const snap = snapshot(session.engine, session.timeline, now);
  const finished = snap.phase === 'finished';
  const label = finished
    ? 'Finished · tap to save'
    : snap.phase === 'paused'
      ? `Paused · ${snap.segment?.label ?? ''}`
      : `${snap.segment?.label ?? 'Starting'} · ${formatDuration(snap.segmentRemainingMs / 1000)} left`;

  return (
    <Pressable
      onPress={() => router.push('/intervals/session')}
      accessibilityRole="button"
      accessibilityLabel={`Workout in progress: ${session.template.name}. ${label}. Open workout.`}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        backgroundColor: colors.intervals,
        borderRadius: radius.lg,
        padding: spacing.lg,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Ionicons name={finished ? 'checkmark-circle' : snap.phase === 'paused' ? 'pause' : 'timer'} size={26} color={colors.onPrimary} />
      <View style={{ flex: 1 }}>
        <AppText variant="subheading" style={{ color: colors.onPrimary }} numberOfLines={1}>
          {session.template.name}
        </AppText>
        <AppText variant="caption" style={{ color: colors.onPrimary, opacity: 0.85 }} numberOfLines={1} tabular>
          {label}
        </AppText>
      </View>
      <AppText variant="subheading" style={{ color: colors.onPrimary }}>
        {finished ? 'Save' : 'Open'}
      </AppText>
      <Ionicons name="chevron-forward" size={18} color={colors.onPrimary} />
    </Pressable>
  );
}
