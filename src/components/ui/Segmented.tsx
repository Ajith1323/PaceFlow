import { Pressable, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { AppText } from './AppText';

type Props<T extends string> = {
  label?: string;
  value: T | undefined;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
};

/** Segmented control for 2–4 mutually exclusive options. */
export function Segmented<T extends string>({ value, options, onChange, label }: Props<T>) {
  const { colors, spacing, radius } = useTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      {label && (
        <AppText variant="caption" color="textSubtle">
          {label}
        </AppText>
      )}
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        style={{ flexDirection: 'row', backgroundColor: colors.surfaceMuted, borderRadius: radius.pill, padding: 4 }}
      >
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={o.label}
              style={{
                flex: 1,
                minHeight: 36,
                justifyContent: 'center',
                borderRadius: radius.pill,
                alignItems: 'center',
                backgroundColor: selected ? colors.primary : 'transparent',
              }}
            >
              <AppText
                variant="caption"
                numberOfLines={1}
                style={{ color: selected ? colors.onPrimary : colors.textMuted, fontWeight: selected ? '700' : '500' }}
              >
                {o.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
