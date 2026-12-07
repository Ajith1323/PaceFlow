import type { Activity } from '../models/activity';
import type { Profile } from '../models/profile';
import type { AppSettings } from '../models/settings';

export const EXPORT_FORMAT_VERSION = 1;

export type ExportPayload = {
  app: 'PaceFlow';
  formatVersion: number;
  exportedAt: string;
  profile: Profile;
  settings: AppSettings;
  activities: Activity[];
};

/** Full JSON backup: everything needed to restore the user's data. */
export function buildExportPayload(params: {
  profile: Profile;
  settings: AppSettings;
  activities: readonly Activity[];
  now?: Date;
}): ExportPayload {
  return {
    app: 'PaceFlow',
    formatVersion: EXPORT_FORMAT_VERSION,
    exportedAt: (params.now ?? new Date()).toISOString(),
    profile: params.profile,
    settings: params.settings,
    activities: [...params.activities].sort((a, b) => a.startedAt - b.startedAt),
  };
}

const CSV_COLUMNS = [
  'id',
  'type',
  'title',
  'started_at',
  'ended_at',
  'duration_sec',
  'distance_m',
  'avg_pace_sec_per_km',
  'calories_kcal',
  'jump_count',
  'notes',
] as const;

/** RFC 4180 escaping, plus a guard against spreadsheet formula injection. */
export function csvCell(value: unknown): string {
  if (value === undefined || value === null) return '';
  let s = String(value);
  if (/^[=+\-@\t\r]/.test(s) && typeof value === 'string') s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Activity summary as CSV for spreadsheets. Times are ISO 8601 (UTC). */
export function activitiesToCsv(activities: readonly Activity[]): string {
  const rows = [...activities]
    .sort((a, b) => a.startedAt - b.startedAt)
    .map((a) =>
      [
        a.id,
        a.type,
        a.title,
        new Date(a.startedAt).toISOString(),
        new Date(a.endedAt).toISOString(),
        Math.round(a.durationSec),
        a.distanceM !== undefined ? Math.round(a.distanceM) : undefined,
        a.avgPaceSecPerKm !== undefined ? Math.round(a.avgPaceSecPerKm) : undefined,
        Math.round(a.caloriesKcal),
        a.jumpCount,
        a.notes,
      ]
        .map(csvCell)
        .join(','),
    );
  return [CSV_COLUMNS.join(','), ...rows].join('\r\n') + '\r\n';
}
