/**
 * PaceFlow design tokens.
 * One source of truth for color, spacing, radius and type. Components read tokens
 * through `useTheme()` and never hardcode colors, so both themes stay consistent.
 */

export const palette = {
  // Brand: "flow" teal for movement, violet for intervals, amber for skipping.
  teal300: '#5EEAD4',
  teal400: '#2DD4BF',
  teal500: '#14B8A6',
  teal700: '#0F766E',
  violet400: '#A78BFA',
  violet600: '#7C3AED',
  amber400: '#FBBF24',
  amber600: '#D97706',
  sky400: '#38BDF8',
  sky600: '#0284C7',
  rose400: '#FB7185',
  rose600: '#E11D48',
  green500: '#22C55E',
  green700: '#15803D',

  ink950: '#070B14',
  ink900: '#0B1220',
  ink850: '#111A2C',
  ink800: '#172238',
  ink700: '#24314B',
  ink500: '#5B6B88',
  ink400: '#8494B2',
  ink200: '#CBD5E5',
  ink100: '#E6ECF5',
  ink50: '#F4F7FB',
  white: '#FFFFFF',
} as const;

export type ColorTokens = {
  background: string;
  surface: string;
  surfaceRaised: string;
  /** Neutral fill for icon wells and chips that must stand out from a card. */
  surfaceMuted: string;
  border: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  /** Primary brand color for fills (buttons, chart bars). */
  primary: string;
  /** Text/icon color that sits on top of `primary`. */
  onPrimary: string;
  /** Primary color used as text on `background` (meets contrast). */
  primaryText: string;
  intervals: string;
  skipping: string;
  cycling: string;
  danger: string;
  success: string;
  tabBar: string;
  chartTrack: string;
};

export const darkColors: ColorTokens = {
  background: palette.ink950,
  surface: palette.ink900,
  surfaceRaised: palette.ink850,
  surfaceMuted: palette.ink800,
  border: palette.ink800,
  text: palette.ink50,
  textMuted: palette.ink200,
  textSubtle: palette.ink400,
  primary: palette.teal400,
  onPrimary: palette.ink950,
  primaryText: palette.teal300,
  intervals: palette.violet400,
  skipping: palette.amber400,
  cycling: palette.sky400,
  danger: palette.rose400,
  success: palette.green500,
  tabBar: palette.ink900,
  chartTrack: palette.ink800,
};

export const lightColors: ColorTokens = {
  background: palette.ink50,
  surface: palette.white,
  surfaceRaised: palette.white,
  surfaceMuted: palette.ink100,
  border: palette.ink100,
  text: palette.ink900,
  textMuted: palette.ink700,
  textSubtle: palette.ink500,
  primary: palette.teal500,
  onPrimary: palette.white,
  primaryText: palette.teal700,
  intervals: palette.violet600,
  skipping: palette.amber600,
  cycling: palette.sky600,
  danger: palette.rose600,
  success: palette.green700,
  tabBar: palette.white,
  chartTrack: palette.ink100,
};

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  xxxl: 40,
} as const;

export const radius = {
  sm: 8,
  md: 14,
  lg: 20,
  xl: 28,
  pill: 999,
} as const;

/** Type scale. `metric` sizes are for large, glanceable workout numbers. */
export const typography = {
  metricXL: { fontSize: 56, lineHeight: 60, fontWeight: '800' },
  metric: { fontSize: 34, lineHeight: 40, fontWeight: '800' },
  title: { fontSize: 28, lineHeight: 34, fontWeight: '800' },
  heading: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
  subheading: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 15, lineHeight: 21, fontWeight: '400' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '500' },
  overline: { fontSize: 11, lineHeight: 14, fontWeight: '700', letterSpacing: 1.2 },
} as const;

export type TypographyVariant = keyof typeof typography;

export type Theme = {
  scheme: 'light' | 'dark';
  colors: ColorTokens;
  spacing: typeof spacing;
  radius: typeof radius;
  typography: typeof typography;
};

export function buildTheme(scheme: 'light' | 'dark'): Theme {
  return {
    scheme,
    colors: scheme === 'dark' ? darkColors : lightColors,
    spacing,
    radius,
    typography,
  };
}
