import { DarkTheme, DefaultTheme } from 'expo-router';

import type { Theme } from './theme';
import { fontFamilies } from './tokens';

type NavTheme = typeof DarkTheme;

/** Navigation (headers, tab scenes) themed from the tokens: no white bars. */
export function navigationTheme({ scheme, colors }: Theme): NavTheme {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  return {
    ...base,
    dark: scheme === 'dark',
    colors: {
      ...base.colors,
      primary: colors.accentText,
      background: colors.bg,
      card: colors.bg,
      text: colors.text,
      border: 'transparent',
      notification: colors.recording,
    },
    fonts: {
      regular: { fontFamily: fontFamilies.reading, fontWeight: '400' },
      medium: { fontFamily: fontFamilies.reading, fontWeight: '500' },
      bold: { fontFamily: fontFamilies.reading, fontWeight: '600' },
      heavy: { fontFamily: fontFamilies.display, fontWeight: '700' },
    },
  };
}
