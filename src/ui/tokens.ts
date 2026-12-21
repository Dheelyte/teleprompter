/** Neutral design system until the brand arrives (Stage 6). Contrast pairs meet WCAG AA. */
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 6, md: 10, lg: 16, pill: 999 } as const;
/** Minimum touch target: 44 pt (iOS) / 48 dp (Android). We use 48 on both. */
export const MIN_TOUCH = 48;
export const fontSize = { sm: 13, md: 16, lg: 20, xl: 28 } as const;

const palette = {
  white: '#FFFFFF',
  black: '#000000',
  gray50: '#F6F7F9',
  gray100: '#ECEEF2',
  gray300: '#C5CAD3',
  gray600: '#5A6270',
  gray800: '#2A2F38',
  gray900: '#16191F',
  blue600: '#1F5FD1',
  blue300: '#8AB4FF',
  red600: '#C62828',
  red300: '#FF8A80',
  green600: '#2E7D32',
  green300: '#81C784',
};

export type ThemeColors = {
  background: string;
  surface: string;
  text: string;
  textMuted: string;
  border: string;
  primary: string;
  onPrimary: string;
  danger: string;
  success: string;
  prompterBackground: string;
  prompterText: string;
  inverseSurface: string;
  onInverseSurface: string;
  inversePrimary: string;
};

export const lightColors: ThemeColors = {
  background: palette.gray50,
  surface: palette.white,
  text: palette.gray900,
  textMuted: palette.gray600,
  border: palette.gray300,
  primary: palette.blue600,
  onPrimary: palette.white,
  danger: palette.red600,
  success: palette.green600,
  prompterBackground: palette.black,
  prompterText: palette.white,
  inverseSurface: palette.gray900,
  onInverseSurface: palette.gray50,
  inversePrimary: palette.blue300,
};

export const darkColors: ThemeColors = {
  background: palette.gray900,
  surface: palette.gray800,
  text: palette.gray50,
  textMuted: palette.gray300,
  border: palette.gray600,
  primary: palette.blue300,
  onPrimary: palette.gray900,
  danger: palette.red300,
  success: palette.green300,
  prompterBackground: palette.black,
  prompterText: palette.white,
  inverseSurface: palette.gray100,
  onInverseSurface: palette.gray900,
  inversePrimary: palette.blue600,
};
