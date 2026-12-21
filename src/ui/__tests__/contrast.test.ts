import { CAMERA_BUTTON_BG, darkColors, lightColors, palette, type ThemeColors } from '../tokens';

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
/** Flattens an rgba() colour over an opaque background. */
function over(rgba: string, bg: string): string {
  const m = /rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/.exec(rgba)!;
  const a = Number(m[4]);
  const b = parseInt(bg.replace('#', ''), 16);
  const ch = (i: number, shift: number) =>
    Math.round(Number(m[i]) * a + ((b >> shift) & 255) * (1 - a));
  return `#${[ch(1, 16), ch(2, 8), ch(3, 0)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

const AA = 4.5;
const SURFACES: (keyof ThemeColors)[] = ['bg', 'surface', 'surfaceHigh'];
/** Every foreground that is used as text (or an essential icon) on a surface. */
const TEXT_ON_SURFACES: (keyof ThemeColors)[] = [
  'text',
  'textMuted',
  'accentText',
  'destructiveText',
];

const PAIRS: [keyof ThemeColors, keyof ThemeColors][] = [
  ...TEXT_ON_SURFACES.flatMap((fg) =>
    SURFACES.map((bg) => [fg, bg] as [keyof ThemeColors, keyof ThemeColors]),
  ).filter(
    // Rule (ADR 0006): destructive red is never text on surfaceHigh; only icons
    // there, which need 3:1 (checked below). On-air red on lifted indigo is 3.7:1.
    ([fg, bg]) => !(fg === 'destructiveText' && bg === 'surfaceHigh'),
  ),
  // Primary button label on its fill.
  ['onAccent', 'accent'],
  // Selected segment: bg-coloured label on a text-coloured fill.
  ['bg', 'text'],
];

describe.each([
  ['dark', darkColors],
  ['light', lightColors],
])('%s theme meets WCAG AA', (_name, colors) => {
  it.each(PAIRS)('%s on %s', (fg, bg) => {
    expect(contrast(colors[fg], colors[bg])).toBeGreaterThanOrEqual(AA);
  });
});

describe('always-dark screens (recorder, prompt-only)', () => {
  it('script white on glass black', () => {
    expect(contrast(darkColors.text, darkColors.glass)).toBeGreaterThanOrEqual(AA);
  });
  it('lavender grey on glass black', () => {
    expect(contrast(darkColors.textMuted, darkColors.glass)).toBeGreaterThanOrEqual(AA);
  });
  it('icons over the camera: script white on the 55% indigo disc, over a white scene', () => {
    // Worst case: the disc over a pure white preview. Icons need 3:1 (non-text).
    expect(contrast(palette.scriptWhite, over(CAMERA_BUTTON_BG, '#ffffff'))).toBeGreaterThanOrEqual(
      3,
    );
  });
  it('voice warning badge: white on its amber', () => {
    expect(contrast('#FFFFFF', '#965A00')).toBeGreaterThanOrEqual(AA);
  });
});

it.each([
  ['dark', darkColors],
  ['light', lightColors],
])('%s: destructive icons on surfaceHigh meet 3:1 (non-text)', (_n, colors) => {
  expect(contrast(colors.destructiveText, colors.surfaceHigh)).toBeGreaterThanOrEqual(3);
});

it('tungsten fails on light backgrounds, which is why light accentText is deep tungsten', () => {
  expect(contrast(palette.tungsten, lightColors.bg)).toBeLessThan(AA);
  expect(contrast(lightColors.accentText, lightColors.bg)).toBeGreaterThanOrEqual(AA);
});
