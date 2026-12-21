import { createContext, useContext } from 'react';
import { Text, type TextProps, type TextStyle } from 'react-native';

import { fontFor } from './fonts';
import { useTheme } from './theme';
import { typeScale, type ThemeColors, type TypeVariant } from './tokens';

export type TextTone = 'default' | 'muted' | 'accent' | 'destructive' | 'onAccent';

const TONE: Record<TextTone, keyof ThemeColors> = {
  default: 'text',
  muted: 'textMuted',
  accent: 'accentText',
  destructive: 'destructiveText',
  onAccent: 'onAccent',
};

type Props = TextProps & {
  variant?: TypeVariant;
  tone?: TextTone;
  /**
   * User text (script, title): drawn in the system font if the variant's font
   * can't draw every character, so it never mixes fonts.
   */
  content?: string;
};

/**
 * Extra text scale on top of the system font size, for the Lab UI gallery's
 * 200% preview (the system setting can't be changed from inside the app). 1 everywhere else.
 */
export const PreviewFontScale = createContext(1);

function scaled(base: TextStyle, k: number): TextStyle {
  if (k === 1) return base;
  return {
    ...base,
    fontSize: base.fontSize !== undefined ? base.fontSize * k : undefined,
    lineHeight: base.lineHeight !== undefined ? base.lineHeight * k : undefined,
  };
}

/** Text in one of the type-scale variants, in a theme colour. */
export function AppText({
  variant = 'body',
  tone = 'default',
  content,
  style,
  children,
  ...rest
}: Props) {
  const { colors } = useTheme();
  const base = scaled(typeScale[variant] as TextStyle, useContext(PreviewFontScale));
  const family =
    content !== undefined && base.fontFamily ? fontFor(base.fontFamily, content) : base.fontFamily;
  return (
    <Text
      style={[
        base,
        { color: colors[TONE[tone]] },
        family !== base.fontFamily ? { fontFamily: family } : null,
        style,
      ]}
      {...rest}
    >
      {content ?? children}
    </Text>
  );
}

/** Style for a variant with a content-aware family, for TextInput and other non-AppText text. */
export function contentTextStyle(variant: TypeVariant, content: string): TextStyle {
  const base = typeScale[variant] as TextStyle;
  return base.fontFamily ? { ...base, fontFamily: fontFor(base.fontFamily, content) } : base;
}
