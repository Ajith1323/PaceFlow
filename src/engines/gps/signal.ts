import type { TrackState } from './track';

export type SignalStatus = 'searching' | 'good' | 'fair' | 'weak' | 'lost';

export const SIGNAL_LOST_AFTER_MS = 15_000;

/** GPS signal quality for the status pill, from the most recent reading of any kind. */
export function signalStatus(track: TrackState, now: number, maxAccuracyM = 30): SignalStatus {
  const f = track.lastFix;
  if (!f) return 'searching';
  if (now - f.timestamp > SIGNAL_LOST_AFTER_MS) return 'lost';
  if (f.accuracy === null || f.accuracy > maxAccuracyM) return 'weak';
  if (f.accuracy <= 12) return 'good';
  return 'fair';
}

export const SIGNAL_LABEL: Record<SignalStatus, string> = {
  searching: 'Finding GPS…',
  good: 'GPS good',
  fair: 'GPS fair',
  weak: 'GPS weak',
  lost: 'GPS lost',
};
