import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { AppText } from './AppText';

type Props = {
  label: string;
  value: string;
  unit?: string;
  icon?: ComponentProps<typeof Ionicons>['name'];
  /** Accent color for the icon; defaults to the primary color. */
  accent?: string;
};

/** A single labelled metric. Value and unit are read together by screen readers. */
export function StatTile({ label, value, unit, icon, accent }: Props) {
  const { colors, spacing } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}${unit ? ` ${unit}` : ''}`}
      style={{ flex: 1, gap: spacing.xs, minWidth: 0 }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
        {icon && <Ionicons name={icon} size={14} color={accent ?? colors.primaryText} />}
        <AppText variant="overline" color="textSubtle" numberOfLines={1}>
          {label}
        </AppText>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.xxs }}>
        <AppText variant="heading" tabular numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </AppText>
        {unit && (
          <AppText variant="caption" color="textSubtle">
            {unit}
          </AppText>
        )}
      </View>
    </View>
  );
}
