import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { darkColors, lightColors, type ThemeColors } from './tokens';

export type Scheme = 'light' | 'dark';
export type Theme = { scheme: Scheme; colors: ThemeColors };

const DARK: Theme = { scheme: 'dark', colors: darkColors };
const LIGHT: Theme = { scheme: 'light', colors: lightColors };

const ThemeContext = createContext<Theme>(DARK);

/** Follows the phone's light/dark setting; dark when the phone doesn't say. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const scheme = useColorScheme() === 'light' ? 'light' : 'dark';
  const value = scheme === 'light' ? LIGHT : DARK;
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** The recorder and prompt-only mode are always dark. */
export function ForceDark({ children }: { children: ReactNode }) {
  return <ThemeContext.Provider value={DARK}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}

/** Theme for a fixed scheme (UI gallery shows both). */
export function SchemeProvider({ scheme, children }: { scheme: Scheme; children: ReactNode }) {
  const value = useMemo(() => (scheme === 'light' ? LIGHT : DARK), [scheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
