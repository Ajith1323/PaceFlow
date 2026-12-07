import { activitiesToCsv, buildExportPayload, csvCell, EXPORT_FORMAT_VERSION } from '../export/exportFormats';
import type { Activity } from '../models/activity';
import { DEFAULT_SETTINGS } from '../models/settings';

const run: Activity = {
  id: 'r1',
  type: 'outdoor_run',
  startedAt: Date.UTC(2026, 11, 7, 7, 0, 0),
  endedAt: Date.UTC(2026, 11, 7, 7, 30, 0),
  durationSec: 1800,
  distanceM: 5012.4,
  avgPaceSecPerKm: 359.1,
  caloriesKcal: 380.6,
  notes: 'Felt "great", windy',
};
const skip: Activity = {
  id: 's1',
  type: 'skipping',
  startedAt: Date.UTC(2026, 11, 6, 18, 0, 0),
  endedAt: Date.UTC(2026, 11, 6, 18, 15, 0),
  durationSec: 900,
  caloriesKcal: 190,
  jumpCount: 1500,
};

describe('buildExportPayload', () => {
  it('includes metadata and sorts activities oldest first', () => {
    const p = buildExportPayload({
      profile: { displayName: 'Sam' },
      settings: DEFAULT_SETTINGS,
      activities: [run, skip],
      now: new Date('2026-12-07T10:00:00Z'),
    });
    expect(p.app).toBe('PaceFlow');
    expect(p.formatVersion).toBe(EXPORT_FORMAT_VERSION);
    expect(p.exportedAt).toBe('2026-12-07T10:00:00.000Z');
    expect(p.activities.map((a) => a.id)).toEqual(['s1', 'r1']);
    expect(JSON.parse(JSON.stringify(p))).toEqual(p);
  });
});

describe('activitiesToCsv', () => {
  it('writes a header, one row per activity and blanks for missing values', () => {
    const lines = activitiesToCsv([run, skip]).trimEnd().split('\r\n');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe(
      'id,type,title,started_at,ended_at,duration_sec,distance_m,avg_pace_sec_per_km,calories_kcal,jump_count,notes',
    );
    expect(lines[1]).toBe('s1,skipping,,2026-12-06T18:00:00.000Z,2026-12-06T18:15:00.000Z,900,,,190,1500,');
    expect(lines[2]).toBe(
      'r1,outdoor_run,,2026-12-07T07:00:00.000Z,2026-12-07T07:30:00.000Z,1800,5012,359,381,,"Felt ""great"", windy"',
    );
  });

  it('returns only the header for no activities', () => {
    expect(activitiesToCsv([])).toBe(
      'id,type,title,started_at,ended_at,duration_sec,distance_m,avg_pace_sec_per_km,calories_kcal,jump_count,notes\r\n',
    );
  });
});

describe('csvCell', () => {
  it('escapes quotes, commas and newlines', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('line1\nline2')).toBe('"line1\nline2"');
    expect(csvCell(undefined)).toBe('');
  });

  it('neutralises spreadsheet formulas in text', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell('+1')).toBe("'+1");
    expect(csvCell(-5)).toBe('-5');
  });
});
