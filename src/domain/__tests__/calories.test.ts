import { DEFAULT_WEIGHT_KG, estimateCalories, runningMet } from '../calculations/calories';

describe('estimateCalories', () => {
  it('returns 0 for zero duration', () => {
    expect(estimateCalories({ type: 'outdoor_run', durationSec: 0, weightKg: 70 })).toBe(0);
  });

  it('applies kcal = MET × kg × h for a fixed-MET activity', () => {
    // skipping MET 11 × 70 kg × 0.25 h = 192.5 → 193
    expect(estimateCalories({ type: 'skipping', durationSec: 900, weightKg: 70 })).toBe(193);
  });

  it('uses speed for runs: a faster run burns more per hour', () => {
    const slow = estimateCalories({ type: 'outdoor_run', durationSec: 3600, distanceM: 8000, weightKg: 70 });
    const fast = estimateCalories({ type: 'outdoor_run', durationSec: 3600, distanceM: 12000, weightKg: 70 });
    expect(fast).toBeGreaterThan(slow);
    // ~10 km/h for an hour at 70 kg ≈ 700 kcal (classic rule of thumb: ~1 kcal/kg/km)
    const tenK = estimateCalories({ type: 'outdoor_run', durationSec: 3600, distanceM: 10000, weightKg: 70 });
    expect(tenK).toBeGreaterThan(600);
    expect(tenK).toBeLessThan(800);
  });

  it('falls back to the default weight', () => {
    const withDefault = estimateCalories({ type: 'cycling', durationSec: 3600 });
    const explicit = estimateCalories({ type: 'cycling', durationSec: 3600, weightKg: DEFAULT_WEIGHT_KG });
    expect(withDefault).toBe(explicit);
  });

  it('scales linearly with weight', () => {
    const a = estimateCalories({ type: 'cardio', durationSec: 3600, weightKg: 50 });
    const b = estimateCalories({ type: 'cardio', durationSec: 3600, weightKg: 100 });
    expect(b).toBe(a * 2);
  });
});

describe('runningMet', () => {
  it('is monotonic in speed and capped', () => {
    expect(runningMet(0)).toBe(1);
    expect(runningMet(8)).toBeLessThan(runningMet(12));
    expect(runningMet(40)).toBe(19);
  });
});
