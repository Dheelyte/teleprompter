/**
 * Text helpers for scripts: search folding, word counting and read time.
 * All are pure and safe for any language.
 */

/** Letters that don't decompose under NFKD but should match their plain form when searching. */
const EXTRA_FOLDS: Record<string, string> = {
  ɓ: 'b',
  ɗ: 'd',
  ƙ: 'k',
  ƴ: 'y',
  ŋ: 'n',
  ı: 'i',
  ß: 'ss',
  ø: 'o',
  đ: 'd',
  ł: 'l',
  æ: 'ae',
  œ: 'oe',
};
const EXTRA_FOLDS_RE = new RegExp(`[${Object.keys(EXTRA_FOLDS).join('')}]`, 'g');

/**
 * Lowercase, NFKD, remove combining marks (accents, tone marks, dots below),
 * fold a few non-decomposing letters. "Ẹ̀ṣọ́" → "eso".
 */
export function foldForSearch(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(EXTRA_FOLDS_RE, (c) => EXTRA_FOLDS[c] ?? c);
}

export function buildSearchText(title: string, body: string): string {
  return `${foldForSearch(title)}\n${foldForSearch(body)}`;
}

/** Escapes a user query for use in `LIKE ? ESCAPE '\'`. */
export function likePattern(query: string): string {
  const folded = foldForSearch(query.trim());
  return `%${folded.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

// Scripts without spaces between words.
const CJK_RE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu;
/** Fallback estimate: CJK characters per "word" for speed purposes. */
export const CJK_CHARS_PER_WORD = 1.5;

type SegmenterLike = {
  segment(input: string): Iterable<{ isWordLike?: boolean; segment?: string }>;
};

function getSegmenter(): SegmenterLike | null {
  const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: object) => SegmenterLike })
    .Segmenter;
  if (typeof Seg !== 'function') return null;
  try {
    return new Seg(undefined, { granularity: 'word' });
  } catch {
    return null;
  }
}

let cachedSegmenter: SegmenterLike | null | undefined;

/** Word count using Intl.Segmenter when the engine has it. */
export function countWords(
  text: string,
  segmenter: SegmenterLike | null = defaultSegmenter(),
): number {
  if (!text.trim()) return 0;
  if (segmenter) {
    let n = 0;
    for (const seg of segmenter.segment(text)) if (seg.isWordLike) n += 1;
    return n;
  }
  return estimateWords(text);
}

function defaultSegmenter(): SegmenterLike | null {
  if (cachedSegmenter === undefined) cachedSegmenter = getSegmenter();
  return cachedSegmenter;
}

/** Fallback: whitespace tokens, with CJK runs estimated from character counts. */
export function estimateWords(text: string): number {
  const cjkChars = text.match(CJK_RE)?.length ?? 0;
  const rest = text.replace(CJK_RE, ' ');
  const tokens = rest.split(/\s+/).filter((t) => /[\p{L}\p{N}]/u.test(t)).length;
  return tokens + Math.ceil(cjkChars / CJK_CHARS_PER_WORD);
}

/**
 * The words of `text`, split exactly as `countWords` counts them (so word
 * indexes agree with the prompter's line index). Without Intl.Segmenter,
 * whitespace tokens; CJK runs then stay inside their token (voice mode is
 * English-only at launch).
 */
export function splitWords(
  text: string,
  segmenter: SegmenterLike | null = defaultSegmenter(),
): string[] {
  if (!text.trim()) return [];
  if (segmenter) {
    const out: string[] = [];
    for (const seg of segmenter.segment(text)) if (seg.isWordLike) out.push(seg.segment ?? '');
    return out;
  }
  return text.split(/\s+/).filter((t) => /[\p{L}\p{N}]/u.test(t));
}

export const DEFAULT_WPM = 140;

export function readTimeMs(words: number, wpm = DEFAULT_WPM): number {
  if (words <= 0 || wpm <= 0) return 0;
  return Math.round((words / wpm) * 60_000);
}

/**
 * Rough reading time for "about 35 seconds" / "about 4 minutes": seconds are
 * rounded to 5 (at least 5) below a minute, minutes to the nearest whole.
 */
export function approxReadTime(ms: number): { unit: 'seconds' | 'minutes'; count: number } {
  const sec = ms / 1000;
  if (sec < 57.5) return { unit: 'seconds', count: Math.max(5, Math.round(sec / 5) * 5) };
  return { unit: 'minutes', count: Math.max(1, Math.round(sec / 60)) };
}

/** "1:05", "12:00", "1:02:03". */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** First non-empty line, trimmed and cut to `max` characters (by code point). */
export function firstLine(body: string, max = 120): string {
  const line =
    body
      .split(/\r?\n/)
      .find((l) => l.trim().length > 0)
      ?.trim() ?? '';
  const chars = Array.from(line);
  return chars.length > max ? `${chars.slice(0, max).join('')}…` : line;
}

/** Strips a UTF-8 BOM and normalises line endings. */
export function cleanImportedText(text: string): string {
  return text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
}

/** A file-system-safe name for exports. Keeps letters in any script. */
export function safeFileName(title: string, fallback = 'script'): string {
  const cleaned = title
    .replace(/[\\/:*?"<>|\u0000-\u001F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return Array.from(cleaned || fallback)
    .slice(0, 60)
    .join('');
}

/** Detects whether a text's first strong character is right-to-left. */
export function isRtl(text: string): boolean {
  const m = text.match(
    /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}]|[\p{L}]/u,
  );
  if (!m) return false;
  return /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}]/u.test(
    m[0],
  );
}
