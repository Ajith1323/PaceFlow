import {
  cmToFeetInches,
  feetInchesToCm,
  kgToLb,
  lbToKg,
  parseDecimal,
  roundTo,
} from '../calculations/units';
import { profileSchema, type FitnessLevel, type Profile } from '../models/profile';
import type { UnitSystem } from '../models/settings';

/** Raw text values as typed into the form. Body measurements are in the user's units. */
export type ProfileFormValues = {
  displayName: string;
  age: string;
  weight: string;
  heightCm: string;
  heightFeet: string;
  heightInches: string;
  fitnessLevel: FitnessLevel | undefined;
};

export type ProfileFormField = 'displayName' | 'age' | 'weight' | 'height';
export type ProfileFormErrors = Partial<Record<ProfileFormField, string>>;

export type ProfileFormResult =
  | { ok: true; profile: Profile }
  | { ok: false; errors: ProfileFormErrors };

export function profileToFormValues(profile: Profile, units: UnitSystem): ProfileFormValues {
  const ft = profile.heightCm !== undefined ? cmToFeetInches(profile.heightCm) : undefined;
  const weight =
    profile.weightKg === undefined
      ? ''
      : String(roundTo(units === 'metric' ? profile.weightKg : kgToLb(profile.weightKg), 1));
  return {
    displayName: profile.displayName,
    age: profile.age !== undefined ? String(profile.age) : '',
    weight,
    heightCm: profile.heightCm !== undefined ? String(Math.round(profile.heightCm)) : '',
    heightFeet: ft ? String(ft.feet) : '',
    heightInches: ft ? String(ft.inches) : '',
    fitnessLevel: profile.fitnessLevel,
  };
}

const RANGE_MESSAGES = {
  age: 'Enter an age between 10 and 110',
  weight: { metric: 'Enter a weight between 25 and 350 kg', imperial: 'Enter a weight between 55 and 770 lb' },
  height: { metric: 'Enter a height between 100 and 250 cm', imperial: 'Enter a height between 3′4″ and 8′2″' },
} as const;

/**
 * Converts form text into a validated, metric `Profile`. Blank optional fields are
 * stored as "not provided"; they never become 0.
 */
export function parseProfileForm(values: ProfileFormValues, units: UnitSystem): ProfileFormResult {
  const errors: ProfileFormErrors = {};

  const displayName = values.displayName.trim();
  if (!displayName) errors.displayName = 'Enter a name';
  else if (displayName.length > 40) errors.displayName = 'Use 40 characters or fewer';

  let age: number | undefined;
  const ageNum = parseDecimal(values.age);
  if (ageNum !== undefined) {
    if (!Number.isInteger(ageNum) || ageNum < 10 || ageNum > 110) errors.age = RANGE_MESSAGES.age;
    else age = ageNum;
  }

  let weightKg: number | undefined;
  const weightNum = parseDecimal(values.weight);
  if (weightNum !== undefined) {
    const kg = units === 'metric' ? weightNum : lbToKg(weightNum);
    if (!Number.isFinite(kg) || kg < 25 || kg > 350) errors.weight = RANGE_MESSAGES.weight[units];
    else weightKg = roundTo(kg, 2);
  }

  let heightCm: number | undefined;
  if (units === 'metric') {
    const cm = parseDecimal(values.heightCm);
    if (cm !== undefined) {
      if (!Number.isFinite(cm) || cm < 100 || cm > 250) errors.height = RANGE_MESSAGES.height.metric;
      else heightCm = roundTo(cm, 1);
    }
  } else {
    const feet = parseDecimal(values.heightFeet);
    const inches = parseDecimal(values.heightInches);
    if (feet !== undefined || inches !== undefined) {
      const f = feet ?? 0;
      const i = inches ?? 0;
      const cm = feetInchesToCm(f, i);
      const valid = Number.isInteger(f) && Number.isFinite(i) && i >= 0 && i < 12 && cm >= 100 && cm <= 250;
      if (!valid) errors.height = RANGE_MESSAGES.height.imperial;
      else heightCm = roundTo(cm, 1);
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  // Final guard: the schema is the single source of truth for what may be stored.
  const parsed = profileSchema.safeParse({
    displayName,
    age,
    weightKg,
    heightCm,
    fitnessLevel: values.fitnessLevel,
  });
  if (!parsed.success) return { ok: false, errors: { displayName: 'Please check your details' } };
  return { ok: true, profile: parsed.data };
}

/**
 * Converts measurement fields when the user switches units mid-edit. Each field is
 * converted independently; a field that doesn't parse is left blank rather than
 * silently reinterpreted (e.g. "70" kg must not become "70" lb).
 */
export function convertFormUnits(values: ProfileFormValues, from: UnitSystem, to: UnitSystem): ProfileFormValues {
  if (from === to) return values;
  const next = { ...values };

  const w = parseDecimal(values.weight);
  next.weight =
    w === undefined || !Number.isFinite(w)
      ? ''
      : String(roundTo(to === 'imperial' ? kgToLb(w) : lbToKg(w), 1));

  if (to === 'imperial') {
    const cm = parseDecimal(values.heightCm);
    if (cm === undefined || !Number.isFinite(cm)) {
      next.heightFeet = '';
      next.heightInches = '';
    } else {
      const { feet, inches } = cmToFeetInches(cm);
      next.heightFeet = String(feet);
      next.heightInches = String(inches);
    }
  } else {
    const ft = parseDecimal(values.heightFeet);
    const inch = parseDecimal(values.heightInches);
    const valid = (ft === undefined || Number.isFinite(ft)) && (inch === undefined || Number.isFinite(inch));
    next.heightCm =
      (ft === undefined && inch === undefined) || !valid
        ? ''
        : String(Math.round(feetInchesToCm(ft ?? 0, inch ?? 0)));
  }
  return next;
}
