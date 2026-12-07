import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { AppText } from './AppText';

type Props = {
  title: string;
  /** Defaults to navigating back (or to Home if there is no history). */
  onBack?: () => void;
  right?: ReactNode;
};

/** Header for pushed stack screens: back button, title, optional action. */
export function ScreenHeader({ title, onBack, right }: Props) {
  const { colors, spacing, radius } = useTheme();
  const back = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')));

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 48 }}>
      <Pressable
        onPress={back}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Back"
        style={({ pressed }) => ({
          width: 40,
          height: 40,
          borderRadius: radius.pill,
          backgroundColor: colors.surfaceRaised,
          borderWidth: 1,
          borderColor: colors.border,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <Ionicons name="chevron-back" size={22} color={colors.text} />
      </Pressable>
      <AppText variant="heading" accessibilityRole="header" numberOfLines={1} style={{ flex: 1 }}>
        {title}
      </AppText>
      {right}
    </View>
  );
}
