import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, Switch, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { palette, type ColorTokens } from '@/theme/tokens';

import { AppText } from './AppText';

type IconName = ComponentProps<typeof Ionicons>['name'];

type BaseProps = {
  icon?: IconName;
  iconColor?: keyof ColorTokens;
  label: string;
  description?: string;
  disabled?: boolean;
};

function RowShell({
  icon,
  iconColor = 'primaryText',
  label,
  description,
  disabled,
  right,
}: BaseProps & { right?: ReactNode }) {
  const { colors, spacing, radius } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        paddingVertical: spacing.md,
        minHeight: 56,
        opacity: disabled ? 0.45 : 1,
      }}
    >
      {icon && (
        <View
          style={{
            width: 34,
            height: 34,
            borderRadius: radius.sm,
            backgroundColor: colors.surfaceMuted,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name={icon} size={18} color={colors[iconColor]} />
        </View>
      )}
      <View style={{ flex: 1, minWidth: 0 }}>
        <AppText variant="subheading">{label}</AppText>
        {description && (
          <AppText variant="caption" color="textSubtle">
            {description}
          </AppText>
        )}
      </View>
      {right}
    </View>
  );
}

/** Navigation or action row with an optional current value and chevron. */
export function ListRow({
  value,
  onPress,
  destructive,
  ...base
}: BaseProps & { value?: string; onPress?: () => void; destructive?: boolean }) {
  const { colors, spacing } = useTheme();
  const content = (
    <RowShell
      {...base}
      iconColor={destructive ? 'danger' : base.iconColor}
      right={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, maxWidth: '45%' }}>
          {value !== undefined && (
            <AppText variant="body" color="textSubtle" numberOfLines={1}>
              {value}
            </AppText>
          )}
          {onPress && <Ionicons name="chevron-forward" size={18} color={colors.textSubtle} />}
        </View>
      }
    />
  );
  if (!onPress) return content;
  return (
    <Pressable
      onPress={onPress}
      disabled={base.disabled}
      accessibilityRole="button"
      accessibilityLabel={value ? `${base.label}, ${value}` : base.label}
      accessibilityHint={base.description}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      {content}
    </Pressable>
  );
}

/** On/off setting row. The whole row toggles, not only the switch. */
export function ToggleRow({
  value,
  onValueChange,
  ...base
}: BaseProps & { value: boolean; onValueChange: (v: boolean) => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => onValueChange(!value)}
      disabled={base.disabled}
      accessibilityRole="switch"
      accessibilityLabel={base.label}
      accessibilityHint={base.description}
      accessibilityState={{ checked: value, disabled: base.disabled }}
    >
      <RowShell
        {...base}
        right={
          <Switch
            value={value}
            onValueChange={onValueChange}
            disabled={base.disabled}
            trackColor={{ false: colors.surfaceMuted, true: colors.primary }}
            thumbColor={palette.white}
            ios_backgroundColor={colors.surfaceMuted}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
          />
        }
      />
    </Pressable>
  );
}

/** Integer stepper row (e.g. weekly workout target). */
export function StepperRow({
  value,
  min,
  max,
  onChange,
  format = String,
  step = (v, dir) => v + dir,
  ...base
}: BaseProps & {
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  /** Next value in a direction; defaults to ±1. Results are clamped to [min, max]. */
  step?: (value: number, direction: -1 | 1) => number;
}) {
  const { colors, spacing, radius } = useTheme();
  const button = (delta: -1 | 1) => {
    const next = Math.min(max, Math.max(min, step(value, delta)));
    const disabled = next === value;
    return (
      <Pressable
        onPress={() => onChange(next)}
        disabled={disabled}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={delta < 0 ? `Decrease ${base.label}` : `Increase ${base.label}`}
        style={{
          width: 34,
          height: 34,
          borderRadius: radius.pill,
          backgroundColor: colors.surfaceMuted,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: disabled ? 0.4 : 1,
        }}
      >
        <Ionicons name={delta < 0 ? 'remove' : 'add'} size={18} color={colors.text} />
      </Pressable>
    );
  };
  return (
    <View accessible={false}>
      <RowShell
        {...base}
        right={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            {button(-1)}
            <AppText variant="subheading" tabular style={{ minWidth: 28, textAlign: 'center' }} accessibilityLiveRegion="polite">
              {format(value)}
            </AppText>
            {button(1)}
          </View>
        }
      />
    </View>
  );
}
