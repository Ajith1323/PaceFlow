import { cmToFeetInches, feetInchesToCm, kgToLb, lbToKg, parseDecimal } from '../calculations/units';
import { formatHeight, formatWeight } from '../calculations/format';
import {
  convertFormUnits,
  parseProfileForm,
  profileToFormValues,
  type ProfileFormValues,
} from '../forms/profileForm';

const blank: ProfileFormValues = {
  displayName: 'Sam',
  age: '',
  weight: '',
  heightCm: '',
  heightFeet: '',
  heightInches: '',
  fitnessLevel: undefined,
};

describe('unit conversions', () => {
  it('round-trips kg ↔ lb', () => {
    expect(kgToLb(1)).toBeCloseTo(2.20462, 4);
    expect(lbToKg(kgToLb(72.5))).toBeCloseTo(72.5, 10);
  });

  it('converts cm ↔ feet/inches', () => {
    expect(cmToFeetInches(178)).toEqual({ feet: 5, inches: 10 });
    expect(cmToFeetInches(182.88)).toEqual({ feet: 6, inches: 0 });
    expect(feetInchesToCm(5, 10)).toBeCloseTo(177.8, 5);
  });

  it('parses decimals, including comma decimals', () => {
    expect(parseDecimal('72')).toBe(72);
    expect(parseDecimal(' 72,5 ')).toBe(72.5);
    expect(parseDecimal('')).toBeUndefined();
    expect(parseDecimal('abc')).toBeNaN();
    expect(parseDecimal('-5')).toBeNaN();
    expect(parseDecimal('1e3')).toBeNaN();
  });

  it('formats weight and height for display', () => {
    expect(formatWeight(72.5, 'metric')).toBe('72.5 kg');
    expect(formatWeight(72.5, 'imperial')).toBe('159.8 lb');
    expect(formatHeight(178, 'metric')).toBe('178 cm');
    expect(formatHeight(178, 'imperial')).toBe('5′ 10″');
  });
});

describe('parseProfileForm', () => {
  it('accepts a name-only profile and stores blanks as not provided', () => {
    const r = parseProfileForm(blank, 'metric');
    expect(r).toEqual({ ok: true, profile: { displayName: 'Sam' } });
  });

  it('trims the name and rejects blank names', () => {
    expect(parseProfileForm({ ...blank, displayName: '  Ana ' }, 'metric')).toMatchObject({
      ok: true,
      profile: { displayName: 'Ana' },
    });
    expect(parseProfileForm({ ...blank, displayName: '   ' }, 'metric')).toMatchObject({
      ok: false,
      errors: { displayName: expect.any(String) },
    });
  });

  it('parses metric values', () => {
    const r = parseProfileForm(
      { ...blank, age: '34', weight: '72,5', heightCm: '178', fitnessLevel: 'intermediate' },
      'metric',
    );
    expect(r).toEqual({
      ok: true,
      profile: { displayName: 'Sam', age: 34, weightKg: 72.5, heightCm: 178, fitnessLevel: 'intermediate' },
    });
  });

  it('converts imperial input to metric storage', () => {
    const r = parseProfileForm({ ...blank, weight: '160', heightFeet: '5', heightInches: '10' }, 'imperial');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.profile.weightKg).toBeCloseTo(72.57, 2);
    expect(r.profile.heightCm).toBeCloseTo(177.8, 1);
  });

  it('reports every invalid field at once with unit-specific messages', () => {
    const r = parseProfileForm({ ...blank, age: '7', weight: '900', heightCm: 'tall' }, 'metric');
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(Object.keys(r.errors).sort()).toEqual(['age', 'height', 'weight']);
    expect(r.errors.weight).toContain('kg');

    const imp = parseProfileForm({ ...blank, weight: '20' }, 'imperial');
    expect(imp.ok).toBe(false);
    if (!imp.ok) expect(imp.errors.weight).toContain('lb');
  });

  it('rejects non-integer ages and inches of 12 or more', () => {
    expect(parseProfileForm({ ...blank, age: '30.5' }, 'metric').ok).toBe(false);
    expect(parseProfileForm({ ...blank, heightFeet: '5', heightInches: '12' }, 'imperial').ok).toBe(false);
  });

  it('round-trips through form values', () => {
    const profile = { displayName: 'Sam', age: 40, weightKg: 80, heightCm: 180 };
    for (const units of ['metric', 'imperial'] as const) {
      const r = parseProfileForm(profileToFormValues(profile, units), units);
      expect(r.ok).toBe(true);
      if (!r.ok) continue;
      expect(r.profile.age).toBe(40);
      expect(r.profile.weightKg).toBeCloseTo(80, 0);
      expect(r.profile.heightCm).toBeCloseTo(180, 0);
    }
  });
});

describe('convertFormUnits', () => {
  it('converts typed metric values to imperial and back', () => {
    const imp = convertFormUnits({ ...blank, weight: '80', heightCm: '180' }, 'metric', 'imperial');
    expect(imp.weight).toBe('176.4');
    expect(imp.heightFeet).toBe('5');
    expect(imp.heightInches).toBe('11');
    const met = convertFormUnits(imp, 'imperial', 'metric');
    expect(Number(met.weight)).toBeCloseTo(80, 0);
    expect(met.heightCm).toBe('180');
  });

  it('clears unparseable measurements instead of reinterpreting them', () => {
    const r = convertFormUnits({ ...blank, weight: 'heavy', heightCm: '' }, 'metric', 'imperial');
    expect(r.weight).toBe('');
    expect(r.heightFeet).toBe('');
  });

  it('works even when other fields are invalid', () => {
    const r = convertFormUnits({ ...blank, displayName: '', weight: '70' }, 'metric', 'imperial');
    expect(r.weight).toBe('154.3');
    expect(r.displayName).toBe('');
  });
});
