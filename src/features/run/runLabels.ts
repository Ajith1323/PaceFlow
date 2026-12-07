import type { GpsActivityType } from '@/engines/gps/runSummary';

export const GPS_ACTIVITY_LABEL: Record<GpsActivityType, string> = {
  outdoor_run: 'Run',
  walk: 'Walk',
  cycling: 'Ride',
};

export const GPS_ACTIVITY_TITLE: Record<GpsActivityType, string> = {
  outdoor_run: 'Outdoor run',
  walk: 'Walk',
  cycling: 'Cycling',
};

export function isGpsActivityType(v: unknown): v is GpsActivityType {
  return v === 'outdoor_run' || v === 'walk' || v === 'cycling';
}
