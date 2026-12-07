import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

import { AppText } from '@/components/ui/AppText';
import { useTheme } from '@/theme/ThemeProvider';

export type BarDatum = {
  label: string;
  value: number;
  /** Highlight (e.g. today). */
  active?: boolean;
};

type Props = {
  data: BarDatum[];
  height?: number;
  accessibilityLabel: string;
};

/**
 * Lightweight SVG bar chart (no charting dependency). Each bar gets a full-height
 * track so empty days still read as days, and the active bar uses the brand color.
 * Labels are regular Text so they use the app font on every platform.
 */
export function WeeklyBarChart({ data, height = 120, accessibilityLabel }: Props) {
  const { colors, spacing } = useTheme();
  const [width, setWidth] = useState(0);

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const max = Math.max(1, ...data.map((d) => d.value));
  const slot = data.length > 0 ? width / data.length : 0;
  const barWidth = Math.min(28, slot * 0.55);
  const r = barWidth / 2;

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
      <View onLayout={onLayout} style={{ height }}>
        {width > 0 && (
          <Svg width={width} height={height}>
            {data.map((d, i) => {
              const x = i * slot + (slot - barWidth) / 2;
              const h = d.value > 0 ? Math.max(barWidth, (d.value / max) * height) : 0;
              return [
                <Rect key={`t${i}`} x={x} y={0} width={barWidth} height={height} rx={r} fill={colors.chartTrack} />,
                h > 0 && (
                  <Rect
                    key={`b${i}`}
                    x={x}
                    y={height - h}
                    width={barWidth}
                    height={h}
                    rx={r}
                    fill={d.active ? colors.primary : colors.textSubtle}
                    opacity={d.active ? 1 : 0.6}
                  />
                ),
              ];
            })}
          </Svg>
        )}
      </View>
      <View style={{ flexDirection: 'row', marginTop: spacing.sm }}>
        {data.map((d, i) => (
          <AppText
            key={`l${i}`}
            variant="caption"
            align="center"
            color={d.active ? 'text' : 'textSubtle'}
            style={{ flex: 1, fontWeight: d.active ? '800' : '500' }}
          >
            {d.label}
          </AppText>
        ))}
      </View>
    </View>
  );
}
