import { View } from 'react-native';

import type { Timeline } from '@/engines/interval/timeline';
import { useTheme } from '@/theme/ThemeProvider';

import { SEGMENT_COLOR } from '../segmentStyle';

type Props = {
  timeline: Timeline;
  height?: number;
  /** 0–1: segments before this point are drawn full, the rest dimmed. */
  progress?: number;
};

/** Proportional strip of a workout's segments: warm-up, work/rest rounds, cool-down. */
export function TimelineBar({ timeline, height = 10, progress }: Props) {
  const { colors } = useTheme();
  if (timeline.totalMs <= 0) return null;
  const doneMs = progress !== undefined ? progress * timeline.totalMs : timeline.totalMs;

  return (
    <View
      style={{ flexDirection: 'row', height, borderRadius: height / 2, overflow: 'hidden', gap: 2 }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {timeline.segments.map((s) => (
        <View
          key={s.index}
          style={{
            flex: s.durationMs,
            backgroundColor: colors[SEGMENT_COLOR[s.kind]],
            opacity: s.endMs <= doneMs ? 1 : s.startMs < doneMs ? 0.8 : 0.35,
          }}
        />
      ))}
    </View>
  );
}
