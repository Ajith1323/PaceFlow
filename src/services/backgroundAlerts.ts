import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { PlannedAlert } from '@/engines/interval/alertPlan';

/**
 * Local notifications that alert the user to interval changes while PaceFlow is
 * in the background or the screen is locked. Mobile OSes suspend JS timers in the
 * background, so this is how timing cues keep reaching the user.
 *
 * Scheduled when the app goes to the background, cancelled when it returns.
 * Nothing leaves the device: these are local notifications, not push.
 */
const CHANNEL_ID = 'interval-alerts';
const TAG = 'paceflow-interval';

let channelReady = false;

async function ensureChannel() {
  if (Platform.OS !== 'android' || channelReady) return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Interval alerts',
    description: 'Interval changes while your screen is locked',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 350, 150, 350],
    enableVibrate: true,
    sound: 'default',
  });
  channelReady = true;
}

/** Asks for notification permission once, at workout start. Returns whether alerts can be shown. */
export async function ensureAlertPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/** Exact delivery on Android needs the exact-alarm permission; otherwise use best effort. */
async function deliveryMode(): Promise<'alarmClock' | 'bestEffort'> {
  if (Platform.OS !== 'android') return 'bestEffort';
  try {
    return (await Notifications.getExactAlarmPermissionsAsync()).granted ? 'alarmClock' : 'bestEffort';
  } catch {
    return 'bestEffort';
  }
}

export async function scheduleIntervalAlerts(alerts: PlannedAlert[], vibrate: boolean): Promise<void> {
  if (Platform.OS === 'web' || alerts.length === 0) return;
  try {
    const { granted } = await Notifications.getPermissionsAsync();
    if (!granted) return;
    await ensureChannel();
    const delivery = await deliveryMode();
    const now = Date.now();
    for (const a of alerts) {
      if (a.at <= now + 500) continue;
      await Notifications.scheduleNotificationAsync({
        content: { title: a.title, body: a.body, sound: 'default', vibrate: vibrate ? [0, 350, 150, 350] : undefined, data: { tag: TAG } },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: a.at,
          channelId: CHANNEL_ID,
          delivery,
        },
      });
    }
  } catch (e) {
    if (__DEV__) console.warn('[PaceFlow] Could not schedule interval alerts', e);
  }
}

/** Cancels only PaceFlow's interval alerts, leaving any other scheduled notifications. */
export async function cancelIntervalAlerts(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      scheduled
        .filter((n) => (n.content.data as { tag?: unknown } | undefined)?.tag === TAG)
        .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
    );
  } catch (e) {
    if (__DEV__) console.warn('[PaceFlow] Could not cancel interval alerts', e);
  }
}
