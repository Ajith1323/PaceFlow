import { Children, Fragment, isValidElement, type PropsWithChildren } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { AppText } from './AppText';

type Props = PropsWithChildren<{ title?: string; footer?: string }>;

/** A titled card of rows separated by hairlines, like a settings section. */
export function RowGroup({ title, footer, children }: Props) {
  const { colors, spacing, radius } = useTheme();
  const rows = Children.toArray(children).filter(isValidElement);

  return (
    <View style={{ gap: spacing.sm }}>
      {title && (
        <AppText variant="overline" color="textSubtle" accessibilityRole="header" style={{ marginLeft: spacing.xs }}>
          {title}
        </AppText>
      )}
      <View
        style={{
          backgroundColor: colors.surface,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: colors.border,
          paddingHorizontal: spacing.lg,
        }}
      >
        {rows.map((row, i) => (
          <Fragment key={row.key ?? i}>
            {i > 0 && <View style={{ height: 1, backgroundColor: colors.border }} />}
            {row}
          </Fragment>
        ))}
      </View>
      {footer && (
        <AppText variant="caption" color="textSubtle" style={{ marginHorizontal: spacing.xs }}>
          {footer}
        </AppText>
      )}
    </View>
  );
}
