import { useState, type ComponentProps } from 'react';
import { Platform, TextInput, View, type TextInputProps, type TextStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { AppText } from './AppText';

/** The field draws its own focus border; hide the browser's default outline on web. */
const WEB_NO_OUTLINE = (Platform.OS === 'web' ? { outlineStyle: 'none' } : null) as TextStyle | null;

type Props = Omit<TextInputProps, 'style'> & {
  label: string;
  error?: string;
  hint?: string;
  /** Unit shown inside the field, e.g. "kg". */
  suffix?: string;
  flex?: number;
  ref?: ComponentProps<typeof TextInput>['ref'];
};

export function TextField({ label, error, hint, suffix, flex, onFocus, onBlur, ref, ...inputProps }: Props) {
  const { colors, spacing, radius, typography } = useTheme();
  const [focused, setFocused] = useState(false);

  const borderColor = error ? colors.danger : focused ? colors.primary : colors.border;

  return (
    <View style={{ gap: spacing.xs, flex, minWidth: 0 }}>
      <AppText variant="caption" color="textMuted">
        {label}
      </AppText>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: colors.surfaceRaised,
          borderWidth: 1.5,
          borderColor,
          borderRadius: radius.md,
          paddingHorizontal: spacing.md,
          minHeight: 50,
        }}
      >
        <TextInput
          ref={ref}
          {...inputProps}
          accessibilityLabel={inputProps.accessibilityLabel ?? label}
          accessibilityHint={error ?? hint}
          placeholderTextColor={colors.textSubtle}
          selectionColor={colors.primary}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[typography.body, { flex: 1, minWidth: 0, color: colors.text, paddingVertical: spacing.sm }, WEB_NO_OUTLINE]}
        />
        {suffix && (
          <AppText variant="caption" color="textSubtle" style={{ marginLeft: spacing.sm }}>
            {suffix}
          </AppText>
        )}
      </View>
      {error ? (
        <AppText variant="caption" color="danger" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="caption" color="textSubtle">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}
