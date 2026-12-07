import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  /** 0–1; values above 1 render full. */
  progress: number;
  color?: string;
  height?: number;
  accessibilityLabel: string;
};

export function ProgressBar({ progress, color, height = 10, accessibilityLabel }: Props) {
  const { colors } = useTheme();
  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={{ height, borderRadius: height / 2, backgroundColor: colors.chartTrack, overflow: 'hidden' }}
    >
      <View style={{ width: `${clamped * 100}%`, height: '100%', borderRadius: height / 2, backgroundColor: color ?? colors.primary }} />
    </View>
  );
}
