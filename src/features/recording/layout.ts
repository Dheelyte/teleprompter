import type { LayoutProfile, LayoutSettings } from '@/features/settings';

export type Rect = { top: number; left: number; width: number; height: number };
export type Insets = { top: number; bottom: number; left: number; right: number };
/** Which way the phone's top edge (where the front lens is) points on screen. */
export type LensSide = 'top' | 'left' | 'right';

/** Minimum width of the text column in landscape, as a share of the screen. */
const LANDSCAPE_MIN_WIDTH_PCT = 45;

/**
 * Where the script sits over the camera preview.
 * - front: at the lens edge. Portrait: top band. Landscape: a column on the lens side.
 * - back: a strip at the bottom (or top) for whoever holds the phone.
 * Always inside the safe area, so notches and cut-outs don't cover text.
 */
export function textAreaRect(opts: {
  profile: Exclude<LayoutProfile, 'promptOnly'>;
  layout: LayoutSettings;
  screen: { width: number; height: number };
  insets: Insets;
  lensSide: LensSide;
}): Rect {
  const { profile, layout, screen, insets, lensSide } = opts;
  const safe = {
    top: insets.top,
    left: insets.left,
    width: Math.max(0, screen.width - insets.left - insets.right),
    height: Math.max(0, screen.height - insets.top - insets.bottom),
  };
  const pct = layout.textAreaHeightPct / 100;

  if (profile === 'front' && lensSide !== 'top') {
    const width = Math.round(safe.width * Math.max(pct, LANDSCAPE_MIN_WIDTH_PCT / 100));
    const left = lensSide === 'left' ? safe.left : safe.left + safe.width - width;
    return { top: safe.top, left, width, height: safe.height };
  }
  const height = Math.round(safe.height * pct);
  const atBottom = profile === 'back' && layout.textAnchor === 'bottom';
  return {
    top: atBottom ? safe.top + safe.height - height : safe.top,
    left: safe.left,
    width: safe.width,
    height,
  };
}
