import { darkColors, lightColors, type ThemeColors } from '../tokens';

/** WCAG 2.x relative luminance and contrast ratio. */
function luminance(hex: string): number {
  const n = parseInt(hex.replace('#', ''), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

const AA = 4.5;
/** Pairs actually used for text (foreground on background). */
const PAIRS: [keyof ThemeColors, keyof ThemeColors][] = [
  ['text', 'background'],
  ['text', 'surface'],
  ['textMuted', 'background'],
  ['textMuted', 'surface'],
  ['onPrimary', 'primary'],
  ['onPrimary', 'danger'],
  ['primary', 'background'],
  ['primary', 'surface'],
  ['danger', 'background'],
  ['danger', 'surface'],
  ['onInverseSurface', 'inverseSurface'],
  ['inversePrimary', 'inverseSurface'],
  ['prompterText', 'prompterBackground'],
];

describe.each([
  ['light', lightColors],
  ['dark', darkColors],
])('%s theme meets WCAG AA', (_name, colors) => {
  it.each(PAIRS)('%s on %s', (fg, bg) => {
    expect(contrast(colors[fg], colors[bg])).toBeGreaterThanOrEqual(AA);
  });
});

describe('fixed overlay colours over the camera (worst case: on black, alpha ignored)', () => {
  it.each([
    ['voice "Listening…" badge', '#FFFFFF', '#965A00'],
    ['recorder warning', '#FFFFFF', '#B71C1C'],
    ['review notice', '#FFD54F', '#000000'],
  ])('%s', (_n, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(AA);
  });
});
