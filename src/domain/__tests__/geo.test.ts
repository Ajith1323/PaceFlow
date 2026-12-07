import { haversineDistanceM, isValidCoordinate, pathDistanceM } from '../calculations/geo';

describe('haversineDistanceM', () => {
  it('returns 0 for identical points', () => {
    const p = { latitude: 51.5007, longitude: -0.1246 };
    expect(haversineDistanceM(p, p)).toBe(0);
  });

  it('matches a known long distance (London → Paris ≈ 343.5 km)', () => {
    const london = { latitude: 51.5074, longitude: -0.1278 };
    const paris = { latitude: 48.8566, longitude: 2.3522 };
    expect(haversineDistanceM(london, paris) / 1000).toBeCloseTo(343.5, 0);
  });

  it('measures one degree of latitude as ≈111.2 km', () => {
    const d = haversineDistanceM({ latitude: 0, longitude: 0 }, { latitude: 1, longitude: 0 });
    expect(d).toBeGreaterThan(111_150);
    expect(d).toBeLessThan(111_250);
  });

  it('is accurate at running scale (≈10 m steps)', () => {
    // 0.00009° latitude ≈ 10.0 m
    const d = haversineDistanceM({ latitude: 12.97, longitude: 77.59 }, { latitude: 12.97009, longitude: 77.59 });
    expect(d).toBeCloseTo(10.0, 0);
  });

  it('is symmetric', () => {
    const a = { latitude: 40.7128, longitude: -74.006 };
    const b = { latitude: 34.0522, longitude: -118.2437 };
    expect(haversineDistanceM(a, b)).toBeCloseTo(haversineDistanceM(b, a), 6);
  });

  it('handles antipodal points without NaN', () => {
    const d = haversineDistanceM({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 180 });
    expect(Number.isNaN(d)).toBe(false);
    expect(d / 1000).toBeCloseTo(20_015, -1);
  });

  it('handles crossing the antimeridian', () => {
    const d = haversineDistanceM({ latitude: 0, longitude: 179.9999 }, { latitude: 0, longitude: -179.9999 });
    expect(d).toBeCloseTo(22.2, 0);
  });
});

describe('pathDistanceM', () => {
  it('returns 0 for empty and single-point paths', () => {
    expect(pathDistanceM([])).toBe(0);
    expect(pathDistanceM([{ latitude: 1, longitude: 1 }])).toBe(0);
  });

  it('sums segment distances', () => {
    const pts = [
      { latitude: 0, longitude: 0 },
      { latitude: 0, longitude: 0.001 },
      { latitude: 0, longitude: 0.002 },
    ];
    const direct = haversineDistanceM(pts[0]!, pts[2]!);
    expect(pathDistanceM(pts)).toBeCloseTo(direct, 3);
  });
});

describe('isValidCoordinate', () => {
  it('rejects out-of-range and non-finite values', () => {
    expect(isValidCoordinate({ latitude: 91, longitude: 0 })).toBe(false);
    expect(isValidCoordinate({ latitude: 0, longitude: -181 })).toBe(false);
    expect(isValidCoordinate({ latitude: NaN, longitude: 0 })).toBe(false);
    expect(isValidCoordinate({ latitude: 45, longitude: 90 })).toBe(true);
  });
});
