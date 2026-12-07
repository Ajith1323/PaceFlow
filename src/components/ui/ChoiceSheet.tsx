import Ionicons from '@expo/vector-icons/Ionicons';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/ThemeProvider';

import { AppText } from './AppText';

export type Choice<T> = { value: T; label: string; description?: string };

type Props<T> = {
  visible: boolean;
  title: string;
  choices: Choice<T>[];
  selected: T | undefined;
  onSelect: (value: T) => void;
  onClose: () => void;
};

/**
 * Bottom sheet for picking one option from a list. Used instead of Alert, which
 * is limited to three buttons on Android.
 */
export function ChoiceSheet<T extends string | number>({ visible, title, choices, selected, onSelect, onClose }: Props<T>) {
  const { colors, spacing, radius } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable
        onPress={onClose}
        accessibilityLabel="Close"
        style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}
      >
        <Pressable
          // Stops taps inside the sheet from closing it.
          onPress={() => undefined}
          accessible={false}
          style={{
            backgroundColor: colors.surface,
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
            paddingTop: spacing.sm,
            paddingBottom: Math.max(insets.bottom, spacing.lg),
            maxHeight: '75%',
          }}
        >
          <View
            style={{
              alignSelf: 'center',
              width: 40,
              height: 4,
              borderRadius: 2,
              backgroundColor: colors.surfaceMuted,
              marginBottom: spacing.md,
            }}
          />
          <AppText variant="heading" accessibilityRole="header" style={{ paddingHorizontal: spacing.xl, marginBottom: spacing.sm }}>
            {title}
          </AppText>
          <ScrollView>
            {choices.map((c) => {
              const isSelected = c.value === selected;
              return (
                <Pressable
                  key={String(c.value)}
                  onPress={() => {
                    onSelect(c.value);
                    onClose();
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={c.description ? `${c.label}. ${c.description}` : c.label}
                  style={({ pressed }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingHorizontal: spacing.xl,
                    paddingVertical: spacing.md,
                    minHeight: 52,
                    backgroundColor: pressed ? colors.surfaceRaised : 'transparent',
                  })}
                >
                  <View style={{ flex: 1 }}>
                    <AppText variant="subheading" color={isSelected ? 'primaryText' : 'text'}>
                      {c.label}
                    </AppText>
                    {c.description && (
                      <AppText variant="caption" color="textSubtle">
                        {c.description}
                      </AppText>
                    )}
                  </View>
                  {isSelected && <Ionicons name="checkmark" size={22} color={colors.primaryText} />}
                </Pressable>
              );
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
