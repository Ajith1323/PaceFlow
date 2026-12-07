import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/ui';
import { useRunSessionStore } from '@/data/stores/runSessionStore';
import { useSettingsStore } from '@/data/stores/settingsStore';
import { distanceUnit, formatDistance, formatDuration } from '@/domain/calculations/format';
import { stopwatchElapsed } from '@/engines/gps/stopwatch';
import { useTheme } from '@/theme/ThemeProvider';

import { GPS_ACTIVITY_TITLE } from '../runLabels';

/** Shown on Home and Start while a GPS activity is recording, so it's one tap away. */
export function ActiveRunBanner() {
  const { colors, spacing, radius } = useTheme();
  const session = useRunSessionStore((s) => s.session);
  const units = useSettingsStore((s) => s.settings.units);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!session) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [session]);

  if (!session) return null;
  const finished = session.clock.status === 'finished';
  const paused = session.clock.status === 'paused';
  const label = finished
    ? 'Finished · tap to save'
    : `${paused ? 'Paused · ' : ''}${formatDistance(session.track.distanceM, units)} ${distanceUnit(units)} · ${formatDuration(stopwatchElapsed(session.clock, now) / 1000)}`;

  return (
    <Pressable
      onPress={() => router.push('/run/session')}
      accessibilityRole="button"
      accessibilityLabel={`${GPS_ACTIVITY_TITLE[session.type]} in progress. ${label}. Open.`}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        backgroundColor: colors.primary,
        borderRadius: radius.lg,
        padding: spacing.lg,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Ionicons name={finished ? 'checkmark-circle' : paused ? 'pause' : 'navigate'} size={24} color={colors.onPrimary} />
      <View style={{ flex: 1 }}>
        <AppText variant="subheading" style={{ color: colors.onPrimary }}>
          {GPS_ACTIVITY_TITLE[session.type]}
        </AppText>
        <AppText variant="caption" tabular style={{ color: colors.onPrimary, opacity: 0.85 }}>
          {label}
        </AppText>
      </View>
      <AppText variant="subheading" style={{ color: colors.onPrimary }}>
        {finished ? 'Save' : 'Open'}
      </AppText>
      <Ionicons name="chevron-forward" size={18} color={colors.onPrimary} />
    </Pressable>
  );
}
