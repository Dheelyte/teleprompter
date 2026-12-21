import { countWords } from '@/lib/text';

/**
 * An index of rendered lines: y offset (within the scroll content) and the
 * range of word indices each line holds. Built from onLayout/onTextLayout.
 * Used to keep the reading position when the layout changes, and by voice mode.
 */
export type IndexedLine = { y: number; height: number; wordStart: number; wordEnd: number };

export type BlockLayout = {
  /** Block's y within the content. */
  y: number;
  wordStart: number;
  wordCount: number;
  /** Lines from onTextLayout, y relative to the block. */
  lines: { y: number; height: number; text: string }[];
};

export function buildLineIndex(blocks: readonly BlockLayout[]): IndexedLine[] {
  const out: IndexedLine[] = [];
  const sorted = [...blocks].sort((a, b) => a.y - b.y);
  for (const b of sorted) {
    let w = b.wordStart;
    const end = b.wordStart + b.wordCount;
    b.lines.forEach((line, i) => {
      const isLast = i === b.lines.length - 1;
      const n = isLast ? end - w : Math.min(countWords(line.text), end - w);
      out.push({ y: b.y + line.y, height: line.height, wordStart: w, wordEnd: w + Math.max(0, n) });
      w += Math.max(0, n);
    });
  }
  return out;
}

/** Index of the line containing content offset `y` (the last line starting at or above y). */
export function lineAtOffset(lines: readonly IndexedLine[], y: number): number {
  if (lines.length === 0) return -1;
  let lo = 0;
  let hi = lines.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if ((lines[mid]?.y ?? 0) <= y) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/** The first word on the line at offset y, for keeping position across relayouts. */
export function wordAtOffset(lines: readonly IndexedLine[], y: number): number {
  const i = lineAtOffset(lines, y);
  return i < 0 ? 0 : (lines[i]?.wordStart ?? 0);
}

/** Index of the line holding word `word`. */
export function lineForWord(lines: readonly IndexedLine[], word: number): number {
  if (lines.length === 0) return -1;
  let lo = 0;
  let hi = lines.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if ((lines[mid]?.wordStart ?? 0) <= word) lo = mid;
    else hi = mid - 1;
  }
  // Skip empty lines that share a wordStart with the next line.
  while (
    lo + 1 < lines.length &&
    lines[lo]?.wordEnd === lines[lo]?.wordStart &&
    lines[lo + 1]?.wordStart === word
  )
    lo++;
  return lo;
}

/** Content offset that puts word `word`'s line at the reading position. */
export function offsetForWord(lines: readonly IndexedLine[], word: number): number {
  const i = lineForWord(lines, word);
  return i < 0 ? 0 : (lines[i]?.y ?? 0);
}
