import coverage from './fontCoverage.json';
import { fontFamilies } from './tokens';

/**
 * Which characters each bundled family can draw, generated from the font files
 * by `scripts/gen-font-coverage.js`. Text with any character outside a family's
 * coverage is drawn in the system font as a whole, so it never mixes fonts
 * (Yoruba/Igbo dotted letters, Hausa hooked letters, Arabic, Hebrew, CJK…).
 */
type Ranges = readonly (readonly [number, number])[];
const RANGES: Record<FamilyKey, Ranges> = coverage as unknown as Record<FamilyKey, Ranges>;

export type FamilyKey = 'atkinson' | 'barlow';
const FAMILY_NAME: Record<string, FamilyKey> = {
  [fontFamilies.reading]: 'atkinson',
  [fontFamilies.display]: 'barlow',
};

function inRanges(ranges: Ranges, cp: number): boolean {
  let lo = 0;
  let hi = ranges.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const r = ranges[mid]!;
    if (cp < r[0]) hi = mid - 1;
    else if (cp > r[1]) lo = mid + 1;
    else return true;
  }
  return false;
}

/** Characters that never need a glyph of their own (controls, joiners, variation selectors). */
function ignorable(cp: number): boolean {
  return (
    cp < 0x20 ||
    (cp >= 0x7f && cp < 0xa0) ||
    cp === 0x200b ||
    cp === 0x200c ||
    cp === 0x200d ||
    cp === 0x2028 ||
    cp === 0x2029 ||
    cp === 0xfeff ||
    (cp >= 0xfe00 && cp <= 0xfe0f)
  );
}

export function familyCovers(family: FamilyKey, text: string): boolean {
  const ranges = RANGES[family];
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    if (!ignorable(cp) && !inRanges(ranges, cp)) return false;
  }
  return true;
}

const cache = new Map<string, boolean>();
const CACHE_MAX = 500;
/** Only short strings (titles, previews) are cached; memoise whole scripts at the call site. */
const CACHE_TEXT_MAX = 256;

/**
 * `fontFamily` to use for `text` in a style whose preferred family is `family`:
 * the family when it covers every character, otherwise `undefined` (system font).
 */
export function fontFor(family: string, text: string): string | undefined {
  const key = FAMILY_NAME[family];
  if (!key) return family;
  if (text.length > CACHE_TEXT_MAX) return familyCovers(key, text) ? family : undefined;
  const cacheKey = `${key}:${text}`;
  let ok = cache.get(cacheKey);
  if (ok === undefined) {
    ok = familyCovers(key, text);
    if (cache.size >= CACHE_MAX) cache.clear();
    cache.set(cacheKey, ok);
  }
  return ok ? family : undefined;
}
