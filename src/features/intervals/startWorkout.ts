import { router } from 'expo-router';
import { Alert, Platform } from 'react-native';

import { useIntervalSessionStore } from '@/data/stores/intervalSessionStore';
import { useSettingsStore } from '@/data/stores/settingsStore';
import type { WorkoutTemplate } from '@/domain/models/workoutTemplate';
import { ensureAlertPermission } from '@/services/backgroundAlerts';

async function begin(template: WorkoutTemplate) {
  // Ask once, before the countdown, so lock-screen alerts can work. Declining is fine.
  await ensureAlertPermission();
  const countdownMs = useSettingsStore.getState().settings.countdownSec * 1000;
  useIntervalSessionStore.getState().begin(template, Date.now(), countdownMs);
  router.push('/intervals/session');
}

/** Starts an interval workout, confirming first if another one is still in progress. */
export function startIntervalWorkout(template: WorkoutTemplate) {
  const current = useIntervalSessionStore.getState().session;
  if (current && current.engine.status !== 'finished') {
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(`End "${current.template.name}" and start "${template.name}"?`)) {
        useIntervalSessionStore.getState().clear();
        void begin(template);
      }
      return;
    }
    Alert.alert('Workout in progress', `End "${current.template.name}" and start "${template.name}"?`, [
      { text: 'Resume current', onPress: () => router.push('/intervals/session') },
      {
        text: 'Start new',
        style: 'destructive',
        onPress: () => {
          useIntervalSessionStore.getState().clear();
          void begin(template);
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
    return;
  }
  void begin(template);
}
