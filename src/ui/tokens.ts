/**
 * Design tokens (ADR 0006, visual design). Screens use the semantic colours in
 * `ThemeColors`, never raw hex values. Every text/background pair is checked for
 * WCAG AA in `__tests__/contrast.test.ts`.
 */

/** Named palette. Only this file and the contrast test refer to it. */
export const palette = {
  studioIndigo: '#141933',
  raisedIndigo: '#1E2546',
  liftedIndigo: '#2A3260',
  scriptWhite: '#F4EFE6',
  lavenderGrey: '#A9AECB',
  tungsten: '#F5A83A',
  onAirRed: '#FF4F45',
  glassBlack: '#000000',
  // Light theme only
  coolPaper: '#EEF1F8',
  paperWhite: '#FFFFFF',
  mist: '#E3E7F2',
  slate: '#565D80',
  deepTungsten: '#8A5300',
  deepRed: '#C4261C',
} as const;

export type ThemeColors = {
  bg: string;
  surface: string;
  surfaceHigh: string;
  text: string;
  textMuted: string;
  /** Fills that mark the next thing to do (primary button, switch track, slider fill). */
  accent: string;
  /** Text and icons on an accent fill. */
  onAccent: string;
  /** Accent used as text or an icon on bg/surface. */
  accentText: string;
  /** On-air: recording only. */
  recording: string;
  /** Destructive actions, as text only. */
  destructiveText: string;
  hairline: string;
  /** True black behind prompt-only text (always dark). */
  glass: string;
};

export const darkColors: ThemeColors = {
  bg: palette.studioIndigo,
  surface: palette.raisedIndigo,
  surfaceHigh: palette.liftedIndigo,
  text: palette.scriptWhite,
  textMuted: palette.lavenderGrey,
  accent: palette.tungsten,
  onAccent: palette.studioIndigo,
  accentText: palette.tungsten,
  recording: palette.onAirRed,
  destructiveText: palette.onAirRed,
  hairline: 'rgba(244,239,230,0.08)',
  glass: palette.glassBlack,
};

export const lightColors: ThemeColors = {
  bg: palette.coolPaper,
  surface: palette.paperWhite,
  surfaceHigh: palette.mist,
  text: palette.studioIndigo,
  textMuted: palette.slate,
  accent: palette.tungsten,
  onAccent: palette.studioIndigo,
  // Tungsten fails contrast on light backgrounds.
  accentText: palette.deepTungsten,
  recording: palette.onAirRed,
  destructiveText: palette.deepRed,
  hairline: 'rgba(20,25,51,0.10)',
  // Prompt-only is always dark; kept for type completeness.
  glass: palette.glassBlack,
};

/** 4-point grid. `edge` is the screen margin, `group` the gap between groups. */
export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  edge: 20,
  xl: 24,
  group: 28,
  xxl: 32,
} as const;

export const radius = {
  chip: 10,
  input: 14,
  group: 18,
  card: 22,
  sheet: 28,
  pill: 999,
} as const;

/** Minimum touch target: 44 pt (iOS) / 48 dp (Android). We use 48 on both. */
/** `bg` (studio indigo) at 55%: icon buttons over the camera preview. */
export const CAMERA_BUTTON_BG = 'rgba(20,25,51,0.55)';

export const MIN_TOUCH = 48;
export const ROW_MIN_HEIGHT = 56;
export const BUTTON_HEIGHT = 52;
export const ICON_SIZE = 24;

/** Font family names as registered by the expo-font config plugin (app.json). */
export const fontFamilies = {
  reading: 'Atkinson Hyperlegible Next',
  display: 'Barlow Condensed',
} as const;

/** Type scale (dp). Use through `AppText` variants. */
export const typeScale = {
  screenTitle: {
    fontFamily: fontFamilies.display,
    fontWeight: '700',
    fontSize: 36,
    lineHeight: 40,
  },
  sectionTitle: {
    fontFamily: fontFamilies.display,
    fontWeight: '600',
    fontSize: 22,
    lineHeight: 28,
  },
  headerTitle: {
    fontFamily: fontFamilies.display,
    fontWeight: '600',
    fontSize: 22,
    lineHeight: 28,
  },
  editorTitle: {
    fontFamily: fontFamilies.display,
    fontWeight: '700',
    fontSize: 32,
    lineHeight: 38,
  },
  cardPreview: {
    fontFamily: fontFamilies.reading,
    fontWeight: '600',
    fontSize: 21,
    lineHeight: 28,
  },
  editorBody: {
    fontFamily: fontFamilies.reading,
    fontWeight: '400',
    fontSize: 21,
    lineHeight: 32,
  },
  body: { fontFamily: fontFamilies.reading, fontWeight: '400', fontSize: 16, lineHeight: 24 },
  bodyMedium: {
    fontFamily: fontFamilies.reading,
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 24,
  },
  small: { fontFamily: fontFamilies.reading, fontWeight: '400', fontSize: 14, lineHeight: 20 },
  button: { fontFamily: fontFamilies.reading, fontWeight: '600', fontSize: 16, lineHeight: 22 },
  number: {
    fontFamily: fontFamilies.display,
    fontWeight: '600',
    fontSize: 24,
    lineHeight: 28,
    fontVariant: ['tabular-nums'],
  },
} as const;

export type TypeVariant = keyof typeof typeScale;
