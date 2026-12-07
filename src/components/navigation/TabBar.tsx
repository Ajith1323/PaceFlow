import Ionicons from '@expo/vector-icons/Ionicons';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

type IconName = ComponentProps<typeof Ionicons>['name'];

const TAB_ICONS: Record<string, { active: IconName; inactive: IconName }> = {
  index: { active: 'home', inactive: 'home-outline' },
  activities: { active: 'list', inactive: 'list-outline' },
  analytics: { active: 'stats-chart', inactive: 'stats-chart-outline' },
  profile: { active: 'person', inactive: 'person-outline' },
};

const START_ROUTE = 'start';

/**
 * Custom bottom bar: four standard tabs plus a raised, circular Start Workout button
 * in the centre so the primary action is always one thumb-tap away.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { colors, spacing } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: colors.tabBar,
        borderTopWidth: 1,
        borderTopColor: colors.border,
        paddingBottom: Math.max(insets.bottom, spacing.sm),
        paddingTop: spacing.sm,
      }}
    >
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const { options } = descriptors[route.key]!;
        const label = typeof options.title === 'string' ? options.title : route.name;

        const onPress = () => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigateToTab(route.key);
        };

        if (route.name === START_ROUTE) {
          return (
            <View key={route.key} style={{ flex: 1, alignItems: 'center' }}>
              <Pressable
                onPress={onPress}
                accessibilityRole="button"
                accessibilityLabel="Start workout"
                accessibilityState={{ selected: focused }}
                style={({ pressed }) => ({
                  marginTop: -26,
                  width: 64,
                  height: 64,
                  borderRadius: 32,
                  backgroundColor: colors.primary,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 4,
                  borderColor: colors.tabBar,
                  transform: [{ scale: pressed ? 0.94 : 1 }],
                  shadowColor: colors.primary,
                  shadowOpacity: 0.45,
                  shadowRadius: 12,
                  shadowOffset: { width: 0, height: 4 },
                  elevation: 8,
                })}
              >
                <Ionicons name="play" size={28} color={colors.onPrimary} style={{ marginLeft: 3 }} />
              </Pressable>
              <AppText variant="caption" color={focused ? 'primaryText' : 'textSubtle'} style={{ marginTop: 2 }}>
                Start
              </AppText>
            </View>
          );
        }

        const icons = TAB_ICONS[route.name] ?? { active: 'ellipse', inactive: 'ellipse-outline' };
        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: focused }}
            style={{ flex: 1, alignItems: 'center', gap: 2, paddingVertical: spacing.xxs }}
          >
            <Ionicons
              name={focused ? icons.active : icons.inactive}
              size={24}
              color={focused ? colors.primaryText : colors.textSubtle}
            />
            <AppText variant="caption" color={focused ? 'primaryText' : 'textSubtle'}>
              {label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
