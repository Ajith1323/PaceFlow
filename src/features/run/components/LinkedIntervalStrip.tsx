import { View } from 'react-native';

import { AppText, ProgressBar } from '@/components/ui';
import { formatDuration } from '@/domain/calculations/format';
import { SEGMENT_COLOR, SEGMENT_TITLE } from '@/features/intervals/segmentStyle';
import { useIntervalSession } from '@/features/intervals/useIntervalSession';
import { useTheme } from '@/theme/ThemeProvider';

/** Current interval while running with an interval workout. Cues come from IntervalController. */
export function LinkedIntervalStrip() {
  const { colors, spacing, radius } = useTheme();
  const { session, snap } = useIntervalSession(500);
  if (!session?.linkedToRun || !snap) return null;

  if (snap.phase === 'finished') {
    return (
      <View style={{ backgroundColor: colors.surfaceRaised, borderRadius: radius.md, padding: spacing.md }}>
        <AppText variant="subheading" color="success">
          {session.template.name} complete · {snap.roundsCompleted}/{snap.totalRounds} rounds
        </AppText>
      </View>
    );
  }

  const seg = snap.segment;
  const color = seg ? colors[SEGMENT_COLOR[seg.kind]] : colors.primary;
  const remaining = snap.phase === 'countdown' ? snap.countdownMs : snap.segmentRemainingMs;

  return (
    <View
      accessible
      accessibilityLabel={`${seg ? SEGMENT_TITLE[seg.kind] : 'Interval'}: ${seg?.label ?? ''}, ${formatDuration(remaining / 1000)} left`}
      style={{ backgroundColor: colors.surfaceRaised, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm, borderLeftWidth: 4, borderLeftColor: color }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <AppText variant="overline" style={{ color }}>
          {snap.phase === 'paused' ? 'Paused' : seg ? SEGMENT_TITLE[seg.kind] : ''}
        </AppText>
        <AppText variant="subheading" style={{ flex: 1 }} numberOfLines={1}>
          {seg?.label}
          {seg?.round !== undefined ? ` · ${seg.round}/${snap.totalRounds}` : ''}
        </AppText>
        <AppText variant="heading" tabular>
          {formatDuration(remaining / 1000)}
        </AppText>
      </View>
      <ProgressBar progress={snap.segmentProgress} color={color} height={6} accessibilityLabel="Interval progress" />
      {snap.nextSegment && (
        <AppText variant="caption" color="textSubtle">
          Next: {snap.nextSegment.label} · {formatDuration(snap.nextSegment.durationMs / 1000)}
        </AppText>
      )}
    </View>
  );
}
