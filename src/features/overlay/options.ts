import type { OverlayLabels, OverlayOptions } from '../../../modules/prompt-overlay';
import {
  LIMITS,
  type LayoutSettings,
  type ReadingSettings,
  type ScriptOverrides,
} from '@/features/settings';
import { countWords, isRtl } from '@/lib/text';
import { fontFor } from '@/ui/fonts';
import { fontFamilies } from '@/ui/tokens';

/**
 * The floating prompter uses the front-camera layout: it sits next to another
 * app's camera, like the in-app recorder with the front camera.
 */
export const OVERLAY_PROFILE = 'front' as const;
export const OVERLAY_OPACITY = 0.85;

export function buildOverlayOptions(
  body: string,
  settings: { reading: ReadingSettings; layout: LayoutSettings },
  labels: OverlayLabels,
): OverlayOptions {
  return {
    text: body,
    wordCount: countWords(body),
    fontFamily: fontFor(fontFamilies.reading, body) ?? null,
    fontSize: settings.layout.fontSize,
    lineHeight: settings.layout.lineHeight,
    wpm: settings.reading.speedWpm,
    minWpm: LIMITS.speedWpm.min,
    maxWpm: LIMITS.speedWpm.max,
    rtl: isRtl(body),
    opacity: OVERLAY_OPACITY,
    labels,
  };
}

/**
 * Where a speed change made in the overlay is saved: the script's own speed if
 * it has one, otherwise the shared reading speed. Null when nothing changed.
 */
export function speedSaveTarget(
  wpm: number,
  reading: ReadingSettings,
  overrides: ScriptOverrides,
): 'script' | 'all' | null {
  if (wpm === reading.speedWpm) return null;
  return overrides.reading?.speedWpm !== undefined ? 'script' : 'all';
}
