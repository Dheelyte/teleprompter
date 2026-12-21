import { MAX_BLOCK_CHARS, splitIntoBlocks, splitSentences } from '../blocks';
import {
  buildLineIndex,
  lineAtOffset,
  lineForWord,
  offsetForWord,
  wordAtOffset,
} from '../lineIndex';
import { createScrollState, pxPerSecond, RAMP_MS, stepScroll } from '../scrollEngine';

jest.mock('expo-sqlite', () => ({}));

describe('pxPerSecond', () => {
  it('converts WPM to pixels per second from the measured layout', () => {
    // 1400 px of content holding 140 words → 10 px per word; 140 wpm → 2.333 words/s
    expect(pxPerSecond(1400, 140, 140)).toBeCloseTo(23.333, 2);
    expect(pxPerSecond(1400, 140, 60)).toBeCloseTo(10);
    expect(pxPerSecond(1400, 140, 300)).toBeCloseTo(50);
  });
  it('is zero when nothing can scroll', () => {
    expect(pxPerSecond(0, 10, 140)).toBe(0);
    expect(pxPerSecond(100, 0, 140)).toBe(0);
    expect(pxPerSecond(100, 10, 0)).toBe(0);
  });
});

describe('stepScroll', () => {
  const run = (s: ReturnType<typeof createScrollState>, ms: number, frame = 16.67) => {
    for (let t = 0; t < ms; t += frame) stepScroll(s, frame);
    return s;
  };

  it('ramps up to speed in about 250 ms', () => {
    const s = createScrollState(1e6);
    s.speed = 100;
    s.playing = true;
    stepScroll(s, 16.67);
    expect(s.velocity).toBeGreaterThan(0);
    expect(s.velocity).toBeLessThan(30);
    run(s, RAMP_MS);
    expect(s.velocity).toBeGreaterThan(93);
    run(s, 500);
    expect(s.velocity).toBeCloseTo(100, 0);
  });

  it('advances position by velocity × dt at steady speed', () => {
    const s = createScrollState(1e6);
    s.speed = 60;
    s.playing = true;
    run(s, 1000);
    const before = s.offset;
    run(s, 1000);
    expect(s.offset - before).toBeCloseTo(60, 0);
  });

  it('ramps down on pause instead of stopping dead', () => {
    const s = createScrollState(1e6);
    s.speed = 100;
    s.playing = true;
    run(s, 1000);
    s.playing = false;
    stepScroll(s, 16.67);
    expect(s.velocity).toBeGreaterThan(50);
    run(s, 600);
    expect(s.velocity).toBe(0);
  });

  it('stops at the end and flags it', () => {
    const s = createScrollState(50);
    s.speed = 100;
    s.playing = true;
    run(s, 2000);
    expect(s.offset).toBe(50);
    expect(s.ended).toBe(true);
  });

  it('leaves the offset alone while dragging', () => {
    const s = createScrollState(1000);
    s.speed = 100;
    s.playing = true;
    s.offset = 300;
    s.dragging = true;
    run(s, 500);
    expect(s.offset).toBe(300);
  });

  it('clamps long frame gaps', () => {
    const s = createScrollState(1e6);
    s.speed = 100;
    s.playing = true;
    s.velocity = 100;
    stepScroll(s, 5000);
    expect(s.offset).toBeCloseTo(10, 0);
  });

  it('ignores zero or negative dt', () => {
    const s = createScrollState(100);
    expect(stepScroll(s, 0)).toEqual(createScrollState(100));
  });
});

describe('splitIntoBlocks', () => {
  it('splits paragraphs on blank lines and numbers words continuously', () => {
    const blocks = splitIntoBlocks('One two.\n\nThree four five.\nSix.\n\n\n  \nSeven');
    expect(blocks.map((b) => b.text)).toEqual(['One two.', 'Three four five.\nSix.', 'Seven']);
    expect(blocks.map((b) => [b.wordStart, b.wordCount])).toEqual([
      [0, 2],
      [2, 4],
      [6, 1],
    ]);
  });
  it('splits very long paragraphs by sentence under the limit', () => {
    const sentence = 'This is a sentence that is fairly long and keeps going for a while. ';
    const para = sentence.repeat(40);
    const blocks = splitIntoBlocks(para);
    expect(blocks.length).toBeGreaterThan(1);
    for (const b of blocks) expect(Array.from(b.text).length).toBeLessThanOrEqual(MAX_BLOCK_CHARS);
    expect(blocks.reduce((n, b) => n + b.wordCount, 0)).toBe(14 * 40);
  });
  it('hard-splits a single enormous sentence', () => {
    const blocks = splitIntoBlocks('word '.repeat(1000).trim());
    for (const b of blocks) expect(Array.from(b.text).length).toBeLessThanOrEqual(MAX_BLOCK_CHARS);
    expect(blocks.reduce((n, b) => n + b.wordCount, 0)).toBe(1000);
  });
  it('handles a long unbroken string (URL) without spaces', () => {
    const blocks = splitIntoBlocks('x'.repeat(2000));
    expect(blocks.map((b) => b.text).join('')).toBe('x'.repeat(2000));
  });
  it('returns nothing for blank scripts', () => {
    expect(splitIntoBlocks(' \n\n ')).toEqual([]);
  });
  it('keeps right-to-left and CJK text intact', () => {
    const blocks = splitIntoBlocks('مرحبا بكم.\n\n我们今天去学校。');
    expect(blocks.map((b) => b.text)).toEqual(['مرحبا بكم.', '我们今天去学校。']);
  });
});

describe('splitSentences fallback', () => {
  it('splits on sentence punctuation and preserves the text', () => {
    const text = 'Hello there. How are you? Fine! 你好。再见';
    const parts = splitSentences(text, null);
    expect(parts.join('')).toBe(text);
    expect(parts.length).toBe(5);
  });
});

describe('line index', () => {
  const lines = buildLineIndex([
    {
      y: 100,
      wordStart: 3,
      wordCount: 5,
      lines: [
        { y: 0, height: 40, text: 'four five six ' },
        { y: 40, height: 40, text: 'seven eight' },
      ],
    },
    { y: 0, wordStart: 0, wordCount: 3, lines: [{ y: 0, height: 40, text: 'one two three' }] },
  ]);

  it('orders lines and assigns word ranges', () => {
    expect(lines).toEqual([
      { y: 0, height: 40, wordStart: 0, wordEnd: 3 },
      { y: 100, height: 40, wordStart: 3, wordEnd: 6 },
      { y: 140, height: 40, wordStart: 6, wordEnd: 8 },
    ]);
  });
  it('finds the line at an offset', () => {
    expect(lineAtOffset(lines, -10)).toBe(0);
    expect(lineAtOffset(lines, 99)).toBe(0);
    expect(lineAtOffset(lines, 100)).toBe(1);
    expect(lineAtOffset(lines, 5000)).toBe(2);
    expect(lineAtOffset([], 10)).toBe(-1);
  });
  it('maps between words and offsets (position kept across relayout)', () => {
    expect(wordAtOffset(lines, 150)).toBe(6);
    expect(lineForWord(lines, 4)).toBe(1);
    expect(offsetForWord(lines, 7)).toBe(140);
    expect(offsetForWord([], 7)).toBe(0);
  });
  it('gives the last line the remaining words of its block', () => {
    const l = buildLineIndex([
      {
        y: 0,
        wordStart: 0,
        wordCount: 4,
        lines: [
          { y: 0, height: 10, text: 'a b' },
          { y: 10, height: 10, text: 'c-d' },
        ],
      },
    ]);
    expect(l[1]).toMatchObject({ wordStart: 2, wordEnd: 4 });
  });
});
