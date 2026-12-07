import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, RefreshControl, View } from 'react-native';

import { AppText, Button, Card, EmptyState, Screen, SectionHeader } from '@/components/ui';
import { useProfileStore } from '@/data/stores/profileStore';
import { useSettingsStore } from '@/data/stores/settingsStore';
import { QuickStartRow } from '@/features/dashboard/components/QuickStartRow';
import { RecentActivityRow } from '@/features/dashboard/components/RecentActivityRow';
import { StreakCard } from '@/features/dashboard/components/StreakCard';
import { TodaySummaryCard } from '@/features/dashboard/components/TodaySummaryCard';
import { WeeklyProgressCard } from '@/features/dashboard/components/WeeklyProgressCard';
import { useDashboard } from '@/features/dashboard/hooks/useDashboard';
import { ActiveWorkoutBanner } from '@/features/intervals/components/ActiveWorkoutBanner';
import { ActiveRunBanner } from '@/features/run/components/ActiveRunBanner';
import { useTheme } from '@/theme/ThemeProvider';

function greeting(now: number): string {
  const h = new Date(now).getHours();
  if (h < 5) return 'Good night';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function HomeScreen() {
  const { colors, spacing, radius } = useTheme();
  const name = useProfileStore((s) => s.profile.displayName);
  const hasWeight = useProfileStore((s) => s.profile.weightKg !== undefined);
  const weeklyTarget = useSettingsStore((s) => s.settings.weeklyWorkoutTarget);
  const units = useSettingsStore((s) => s.settings.units);
  const { summary, now, isLoading, isRefreshing, isEmpty, error, refresh } = useDashboard();

  return (
    <Screen
      refreshControl={
        <RefreshControl refreshing={isRefreshing} onRefresh={refresh} tintColor={colors.primary} />
      }
    >
      {/* Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <AppText variant="caption" color="textSubtle">
            {new Date(now).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
            {' · '}
            {greeting(now)}
          </AppText>
          <AppText variant="title" numberOfLines={1}>
            {name}
          </AppText>
        </View>
        <Pressable
          onPress={() => router.push('/profile')}
          accessibilityRole="button"
          accessibilityLabel="Open profile"
          hitSlop={8}
          style={{
            width: 44,
            height: 44,
            borderRadius: radius.pill,
            backgroundColor: colors.surfaceRaised,
            borderWidth: 1,
            borderColor: colors.border,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <AppText variant="subheading" color="primaryText">
            {name.charAt(0).toUpperCase()}
          </AppText>
        </Pressable>
      </View>

      {error && (
        <Card style={{ borderColor: colors.danger }}>
          <AppText variant="subheading" color="danger">
            Couldn&apos;t load your activities
          </AppText>
          <AppText variant="caption" color="textSubtle" style={{ marginVertical: spacing.xs }}>
            {error}
          </AppText>
          <Button label="Try again" variant="secondary" onPress={refresh} />
        </Card>
      )}

      {isLoading ? (
        <View style={{ paddingVertical: spacing.xxxl, alignItems: 'center' }}>
          <ActivityIndicator color={colors.primary} accessibilityLabel="Loading dashboard" />
        </View>
      ) : (
        <>
          <ActiveRunBanner />
          <ActiveWorkoutBanner />
          <TodaySummaryCard today={summary.today} units={units} usingDefaultWeight={!hasWeight} />

          <SectionHeader title="Quick start" />
          <QuickStartRow />

          <WeeklyProgressCard
            week={summary.week}
            days={summary.weekDays}
            now={now}
            units={units}
            weeklyTarget={weeklyTarget}
          />
          <StreakCard streakDays={summary.streakDays} />

          <SectionHeader
            title="Recent activity"
            actionLabel={isEmpty ? undefined : 'See all'}
            onAction={() => router.push('/activities')}
          />
          <Card style={{ paddingVertical: spacing.sm }}>
            {isEmpty ? (
              <EmptyState
                icon="trail-sign-outline"
                title="Your first workout awaits"
                message="Activities you record appear here, with distance, pace and calories."
                action={
                  <Button
                    label="Start a workout"
                    icon="play"
                    onPress={() => router.push('/start')}
                  />
                }
              />
            ) : (
              summary.recent.map((a, i) => (
                <View
                  key={a.id}
                  style={i > 0 ? { borderTopWidth: 1, borderTopColor: colors.border } : undefined}
                >
                  <RecentActivityRow activity={a} units={units} now={now} />
                </View>
              ))
            )}
          </Card>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, justifyContent: 'center' }}>
            <Ionicons name="lock-closed" size={12} color={colors.textSubtle} />
            <AppText variant="caption" color="textSubtle">
              Your data stays on this device
            </AppText>
          </View>
        </>
      )}
    </Screen>
  );
}
