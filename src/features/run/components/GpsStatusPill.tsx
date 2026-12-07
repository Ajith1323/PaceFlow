import { View } from 'react-native';

import { AppText } from '@/components/ui';
import { SIGNAL_LABEL, type SignalStatus } from '@/engines/gps/signal';
import { useTheme } from '@/theme/ThemeProvider';
import type { ColorTokens } from '@/theme/tokens';

const COLOR: Record<SignalStatus, keyof ColorTokens> = {
  searching: 'skipping',
  good: 'success',
  fair: 'skipping',
  weak: 'danger',
  lost: 'danger',
};

/** GPS quality indicator; bars show 0–3 for quick reading while running. */
export function GpsStatusPill({ status }: { status: SignalStatus }) {
  const { colors, spacing, radius } = useTheme();
  const bars = status === 'good' ? 3 : status === 'fair' ? 2 : status === 'weak' ? 1 : 0;
  const color = colors[COLOR[status]];
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={SIGNAL_LABEL[status]}
      accessibilityLiveRegion="polite"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        backgroundColor: colors.surface,
        borderRadius: radius.pill,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 12 }}>
        {[1, 2, 3].map((b) => (
          <View key={b} style={{ width: 3, height: 4 + b * 2.5, borderRadius: 1, backgroundColor: b <= bars ? color : colors.surfaceMuted }} />
        ))}
      </View>
      <AppText variant="caption" style={{ color: bars === 0 ? color : colors.text }}>
        {SIGNAL_LABEL[status]}
      </AppText>
    </View>
  );
}
