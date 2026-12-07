import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import { Platform, Vibration } from 'react-native';

/**
 * Voice and vibration feedback during workouts. Each call is fire-and-forget and
 * never throws: missing TTS voices or haptics hardware must not break a workout.
 */
export type CoachOptions = { voice: boolean; vibration: boolean };

export type VibrationKind = 'segment' | 'tick' | 'finish' | 'tap';

const PATTERNS: Record<'segment' | 'finish', number[]> = {
  // [wait, vibrate, pause, vibrate, …] in ms (Android). iOS plays a fixed buzz.
  segment: [0, 350, 150, 350],
  finish: [0, 500, 200, 500, 200, 800],
};

function safe(fn: () => unknown) {
  try {
    const r = fn();
    if (r && typeof (r as Promise<unknown>).catch === 'function') (r as Promise<unknown>).catch(() => undefined);
  } catch {
    // Feedback is best-effort.
  }
}

export const coach = {
  /** Speaks text, interrupting anything still being said so cues never queue up late. */
  say(text: string, opts: CoachOptions) {
    if (!opts.voice || Platform.OS === 'web') return;
    safe(() => Speech.stop());
    safe(() => Speech.speak(text, { rate: 1.0, pitch: 1.0 }));
  },

  /** Short phrases like "3", "2", "1" that shouldn't cut off a longer announcement. */
  sayShort(text: string, opts: CoachOptions) {
    if (!opts.voice || Platform.OS === 'web') return;
    safe(() => Speech.speak(text, { rate: 1.1 }));
  },

  vibrate(kind: VibrationKind, opts: CoachOptions) {
    if (!opts.vibration || Platform.OS === 'web') return;
    if (kind === 'tick') return safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
    if (kind === 'tap') return safe(() => Haptics.selectionAsync());
    if (Platform.OS === 'ios') {
      // iOS ignores vibration patterns; use a strong haptic for a clear change cue.
      return safe(() =>
        Haptics.notificationAsync(
          kind === 'finish' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
        ),
      );
    }
    safe(() => Vibration.vibrate(PATTERNS[kind]));
  },

  stop() {
    safe(() => Speech.stop());
    safe(() => Vibration.cancel());
  },
};
