import type { UnitSystem } from '../models/settings';
import type { ActivityType } from '../models/activity';

import { cmToFeetInches, kgToLb, roundTo } from './units';

const M_PER_MILE = 1609.344;

/** 3725 → "1:02:05", 125 → "2:05". */
export function formatDuration(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = h > 0 ? String(m).padStart(2, '0') : String(m);
  return h > 0 ? `${h}:${mm}:${String(sec).padStart(2, '0')}` : `${mm}:${String(sec).padStart(2, '0')}`;
}

/** Compact duration for summaries: 3725 → "1h 2m", 300 → "5m", 40 → "40s". */
export function formatDurationShort(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`;
  if (m > 0) return `${m}m`;
  return `${s}s`;
}

export function distanceValue(meters: number, units: UnitSystem): number {
  return units === 'metric' ? meters / 1000 : meters / M_PER_MILE;
}

export function distanceUnit(units: UnitSystem): string {
  return units === 'metric' ? 'km' : 'mi';
}

/** 5234 m → "5.23". Shows one decimal at ≥100 to stay compact. */
export function formatDistance(meters: number, units: UnitSystem): string {
  const v = distanceValue(meters, units);
  return v >= 100 ? v.toFixed(1) : v.toFixed(2);
}

/** Pace from sec/km into "m:ss" per km or per mile. Undefined/invalid → "--:--". */
export function formatPace(secPerKm: number | undefined, units: UnitSystem): string {
  if (!secPerKm || !Number.isFinite(secPerKm) || secPerKm <= 0) return '--:--';
  const perUnit = units === 'metric' ? secPerKm : secPerKm * (M_PER_MILE / 1000);
  const total = Math.round(perUnit);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export function paceUnit(units: UnitSystem): string {
  return units === 'metric' ? '/km' : '/mi';
}

export const ACTIVITY_LABELS: Record<ActivityType, string> = {
  outdoor_run: 'Outdoor run',
  indoor_run: 'Indoor run',
  walk: 'Walk',
  skipping: 'Skipping',
  cycling: 'Cycling',
  cardio: 'Cardio',
  custom: 'Custom workout',
};

/** 72.5 kg → "72.5 kg" or "159.8 lb". */
export function formatWeight(kg: number, units: UnitSystem): string {
  const v = units === 'metric' ? kg : kgToLb(kg);
  return `${roundTo(v, 1)} ${units === 'metric' ? 'kg' : 'lb'}`;
}

/** 178 cm → "178 cm" or "5′ 10″". */
export function formatHeight(cm: number, units: UnitSystem): string {
  if (units === 'metric') return `${Math.round(cm)} cm`;
  const { feet, inches } = cmToFeetInches(cm);
  return `${feet}′ ${inches}″`;
}
