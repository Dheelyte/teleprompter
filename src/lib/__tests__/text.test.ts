import {
  approxReadTime,
  buildSearchText,
  cleanImportedText,
  countWords,
  estimateWords,
  firstLine,
  foldForSearch,
  formatDuration,
  isRtl,
  likePattern,
  readTimeMs,
  safeFileName,
} from '../text';

describe('foldForSearch', () => {
  it('removes Yoruba tone marks and dots below', () => {
    expect(foldForSearch('Ẹ̀kọ́ ṣe pàtàkì')).toBe('eko se pataki');
    expect(foldForSearch('ỌMỌ')).toBe('omo');
  });
  it('removes Igbo dots below', () => {
    expect(foldForSearch('Ụmụ nwanyị')).toBe('umu nwanyi');
  });
  it('folds Hausa hooked letters', () => {
    expect(foldForSearch('ɓarawo ɗaki ƙasa ƴa')).toBe('barawo daki kasa ya');
  });
  it('folds precomposed and decomposed forms the same way', () => {
    expect(foldForSearch('caf\u00e9')).toBe(foldForSearch('cafe\u0301'));
  });
  it('keeps Arabic, Hebrew and CJK letters', () => {
    expect(foldForSearch('مرحبا')).toBe('مرحبا');
    expect(foldForSearch('שלום')).toBe('שלום');
    expect(foldForSearch('你好')).toBe('你好');
  });
  it('keeps emoji', () => {
    expect(foldForSearch('Hi 👋🏽')).toContain('👋');
  });
});

describe('likePattern', () => {
  it('escapes LIKE wildcards and folds the query', () => {
    expect(likePattern(' 50%_off ')).toBe('%50\\%\\_off%');
    expect(likePattern('Ẹkọ')).toBe('%eko%');
  });
});

describe('buildSearchText', () => {
  it('combines folded title and body', () => {
    expect(buildSearchText('Ọjà', 'Ìlú')).toBe('oja\nilu');
  });
});

describe('countWords', () => {
  const fakeSegmenter = {
    segment: (s: string) => s.split(/(\s+)/).map((p) => ({ isWordLike: /\S/.test(p) })),
  };

  it('returns 0 for blank text', () => {
    expect(countWords('   \n ')).toBe(0);
  });
  it('uses the segmenter when available', () => {
    expect(countWords('one two  three', fakeSegmenter)).toBe(3);
  });
  it('falls back to whitespace tokens without a segmenter', () => {
    expect(countWords('Ẹ kú àárọ̀, ọ̀rẹ́ mi!', null)).toBe(5);
  });
  it('ignores punctuation-only tokens and emoji', () => {
    expect(estimateWords('Hello — world 👋 !')).toBe(2);
  });
  it('estimates CJK from characters', () => {
    expect(estimateWords('我们今天去学校')).toBe(Math.ceil(7 / 1.5));
    expect(estimateWords('こんにちは world')).toBe(1 + Math.ceil(5 / 1.5));
  });
  it('counts Korean by spaces', () => {
    expect(estimateWords('안녕하세요 반갑습니다')).toBe(2);
  });
  it('counts a URL and a very long word as one word each', () => {
    expect(
      estimateWords(
        'see https://example.com/a/b?c=d and Pneumonoultramicroscopicsilicovolcanoconiosis',
      ),
    ).toBe(4);
  });
  it('uses Intl.Segmenter in this engine if present', () => {
    const n = countWords('The quick brown fox.');
    expect(n).toBe(4);
  });
});

describe('readTimeMs / formatDuration', () => {
  it('converts words to time at a given wpm', () => {
    expect(readTimeMs(140, 140)).toBe(60_000);
    expect(readTimeMs(0)).toBe(0);
    expect(readTimeMs(10, 0)).toBe(0);
  });
  it('formats durations', () => {
    expect(formatDuration(65_000)).toBe('1:05');
    expect(formatDuration(3_723_000)).toBe('1:02:03');
    expect(formatDuration(-5)).toBe('0:00');
  });
});

describe('firstLine', () => {
  it('skips blank lines and truncates by code point', () => {
    expect(firstLine('\n\n  Hello there  \nsecond')).toBe('Hello there');
    expect(firstLine('😀'.repeat(5), 3)).toBe('😀😀😀…');
  });
});

describe('import/export helpers', () => {
  it('strips BOM and CRLF', () => {
    expect(cleanImportedText('\uFEFFa\r\nb\rc')).toBe('a\nb\nc');
  });
  it('makes safe file names', () => {
    expect(safeFileName('My: "best" / script?')).toBe('My best script');
    expect(safeFileName('   ')).toBe('script');
    expect(safeFileName('Ọ̀rọ̀ àkọ́kọ́')).toBe('Ọ̀rọ̀ àkọ́kọ́');
  });
});

describe('isRtl', () => {
  it('detects the first strong character direction', () => {
    expect(isRtl('مرحبا بالعالم')).toBe(true);
    expect(isRtl('  123 שלום')).toBe(true);
    expect(isRtl('Hello مرحبا')).toBe(false);
    expect(isRtl('123')).toBe(false);
  });
});

describe('approxReadTime', () => {
  it('rounds seconds to 5 under a minute, minutes above', () => {
    expect(approxReadTime(35_000)).toEqual({ unit: 'seconds', count: 35 });
    expect(approxReadTime(1_000)).toEqual({ unit: 'seconds', count: 5 });
    expect(approxReadTime(33_000)).toEqual({ unit: 'seconds', count: 35 });
    expect(approxReadTime(58_000)).toEqual({ unit: 'minutes', count: 1 });
    expect(approxReadTime(4 * 60_000 + 20_000)).toEqual({ unit: 'minutes', count: 4 });
    expect(approxReadTime(4 * 60_000 + 40_000)).toEqual({ unit: 'minutes', count: 5 });
  });
});
