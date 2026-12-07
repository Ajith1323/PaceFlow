import {
  formatDistance,
  formatDuration,
  formatDurationShort,
  formatPace,
} from '../calculations/format';

describe('formatDuration', () => {
  it.each([
    [0, '0:00'],
    [5, '0:05'],
    [125, '2:05'],
    [3600, '1:00:00'],
    [3725, '1:02:05'],
    [-10, '0:00'],
  ])('%d s → %s', (sec, expected) => {
    expect(formatDuration(sec)).toBe(expected);
  });
});

describe('formatDurationShort', () => {
  it.each([
    [40, '40s'],
    [300, '5m'],
    [3600, '1h'],
    [3725, '1h 2m'],
  ])('%d s → %s', (sec, expected) => {
    expect(formatDurationShort(sec)).toBe(expected);
  });
});

describe('formatDistance', () => {
  it('formats kilometres and miles', () => {
    expect(formatDistance(5234, 'metric')).toBe('5.23');
    expect(formatDistance(1609.344, 'imperial')).toBe('1.00');
    expect(formatDistance(123_456, 'metric')).toBe('123.5');
  });
});

describe('formatPace', () => {
  it('formats sec/km as m:ss', () => {
    expect(formatPace(330, 'metric')).toBe('5:30');
    expect(formatPace(299.6, 'metric')).toBe('5:00');
  });

  it('converts to per-mile', () => {
    // 5:00/km ≈ 8:03/mi
    expect(formatPace(300, 'imperial')).toBe('8:03');
  });

  it('returns a placeholder for missing or invalid pace', () => {
    expect(formatPace(undefined, 'metric')).toBe('--:--');
    expect(formatPace(0, 'metric')).toBe('--:--');
    expect(formatPace(Infinity, 'metric')).toBe('--:--');
  });
});
