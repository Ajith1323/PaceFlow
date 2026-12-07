import { Text, type TextProps } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import type { ColorTokens, TypographyVariant } from '@/theme/tokens';

type Props = TextProps & {
  variant?: TypographyVariant;
  color?: keyof ColorTokens;
  align?: 'left' | 'center' | 'right';
  /** Tabular digits keep live metrics from jittering as numbers change. */
  tabular?: boolean;
};

export function AppText({
  variant = 'body',
  color = 'text',
  align,
  tabular,
  style,
  ...rest
}: Props) {
  const { colors, typography } = useTheme();
  return (
    <Text
      {...rest}
      style={[
        typography[variant],
        { color: colors[color], textAlign: align },
        variant === 'overline' && { textTransform: 'uppercase' },
        tabular && { fontVariant: ['tabular-nums'] },
        style,
      ]}
    />
  );
}
