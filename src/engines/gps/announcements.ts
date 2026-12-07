import type { SplitAnnouncement, UnitSystem } from '@/domain/models/settings';

const M_PER_MILE = 1609.344;

/** Distance between voice split announcements in metres, or undefined when off. */
export function splitIntervalM(setting: SplitAnnouncement, units: UnitSystem): number | undefined {
  if (setting === 'off') return undefined;
  const unit = units === 'metric' ? 1000 : M_PER_MILE;
  return setting === 'half' ? unit / 2 : unit;
}

/** Number of split marks passed at `distanceM`. Announce when this increases. */
export const splitsPassed = (distanceM: number, intervalM: number) => Math.floor(distanceM / intervalM + 1e-9);

function spokenTime(totalSec: number): string {
  const s = Math.round(totalSec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const parts: string[] = [];
  if (h) parts.push(`${h} hour${h === 1 ? '' : 's'}`);
  if (m) parts.push(`${m} minute${m === 1 ? '' : 's'}`);
  if (sec || parts.length === 0) parts.push(`${sec} second${sec === 1 ? '' : 's'}`);
  return parts.join(' ');
}

function spokenPace(secPerUnit: number): string {
  const s = Math.round(secPerUnit);
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return sec === 0 ? `${m} minutes` : `${m} ${sec < 10 ? 'oh ' : ''}${sec}`;
}

function spokenDistance(m: number, units: UnitSystem): string {
  const v = units === 'metric' ? m / 1000 : m / M_PER_MILE;
  const rounded = Math.round(v * 10) / 10;
  const unit = units === 'metric' ? 'kilometre' : 'mile';
  const n = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return `${n} ${unit}${rounded === 1 ? '' : 's'}`;
}

/** e.g. "2 kilometres. Time 11 minutes 4 seconds. Average pace 5 32 per kilometre." */
export function splitAnnouncement(params: {
  distanceM: number;
  elapsedSec: number;
  avgPaceSecPerKm?: number;
  units: UnitSystem;
}): string {
  const { distanceM, elapsedSec, avgPaceSecPerKm, units } = params;
  const parts = [`${spokenDistance(distanceM, units)}.`, `Time ${spokenTime(elapsedSec)}.`];
  if (avgPaceSecPerKm) {
    const perUnit = units === 'metric' ? avgPaceSecPerKm : avgPaceSecPerKm * (M_PER_MILE / 1000);
    parts.push(`Average pace ${spokenPace(perUnit)} per ${units === 'metric' ? 'kilometre' : 'mile'}.`);
  }
  return parts.join(' ');
}

export const GPS_LOST_ANNOUNCEMENT = 'GPS signal lost.';
export const GPS_BACK_ANNOUNCEMENT = 'GPS signal back.';
