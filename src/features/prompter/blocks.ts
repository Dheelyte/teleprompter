import { countWords } from '@/lib/text';

/**
 * Splits a script into paragraph blocks for rendering. Very long paragraphs
 * are split by sentence, because a very tall single Text view can fail to
 * draw on some Android phones.
 */
export type Block = {
  key: string;
  text: string;
  wordStart: number;
  wordCount: number;
  /** Last chunk of its paragraph (paragraph spacing follows it). */
  paragraphEnd: boolean;
};

export const MAX_BLOCK_CHARS = 700;

type SentenceSegmenter = { segment(s: string): Iterable<{ segment: string }> };

function sentenceSegmenter(): SentenceSegmenter | null {
  const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: object) => SentenceSegmenter })
    .Segmenter;
  if (typeof Seg !== 'function') return null;
  try {
    return new Seg(undefined, { granularity: 'sentence' });
  } catch {
    return null;
  }
}

export function splitSentences(
  text: string,
  seg: SentenceSegmenter | null = sentenceSegmenter(),
): string[] {
  if (seg) return Array.from(seg.segment(text), (s) => s.segment).filter((s) => s.length > 0);
  // Fallback: split after sentence punctuation (Latin, CJK, Arabic) followed by space or end.
  const parts = text.match(/[^.!?。！？؟]+(?:[.!?。！？؟]+["'”’)\]]*\s*|$)/gu);
  return parts && parts.join('') === text ? parts : [text];
}

function hardSplit(text: string, max: number): string[] {
  const out: string[] = [];
  let rest = text;
  while (Array.from(rest).length > max) {
    const chars = Array.from(rest);
    const window = chars.slice(0, max).join('');
    const cut = Math.max(window.lastIndexOf(' '), window.lastIndexOf('\n'));
    const at = cut > max / 2 ? cut + 1 : window.length;
    out.push(rest.slice(0, at));
    rest = rest.slice(at);
  }
  if (rest) out.push(rest);
  return out;
}

function chunkParagraph(p: string, max: number): string[] {
  if (Array.from(p).length <= max) return [p];
  const chunks: string[] = [];
  let current = '';
  for (const sentence of splitSentences(p)) {
    const pieces = Array.from(sentence).length > max ? hardSplit(sentence, max) : [sentence];
    for (const piece of pieces) {
      if (current && Array.from(current + piece).length > max) {
        chunks.push(current);
        current = '';
      }
      current += piece;
    }
  }
  if (current) chunks.push(current);
  return chunks.map((c) => c.trimEnd()).filter((c) => c.length > 0);
}

export function splitIntoBlocks(body: string, max = MAX_BLOCK_CHARS): Block[] {
  const paragraphs = body
    .replace(/\r\n?/g, '\n')
    .split(/\n(?:[ \t]*\n)+/)
    .map((p) => p.replace(/^\n+|\s+$/g, ''))
    .filter((p) => p.trim().length > 0);
  const blocks: Block[] = [];
  let word = 0;
  paragraphs.forEach((p, pi) => {
    const chunks = chunkParagraph(p, max);
    chunks.forEach((text, ci) => {
      const wordCount = countWords(text);
      blocks.push({
        key: `${pi}.${ci}`,
        text,
        wordStart: word,
        wordCount,
        paragraphEnd: ci === chunks.length - 1,
      });
      word += wordCount;
    });
  });
  return blocks;
}
