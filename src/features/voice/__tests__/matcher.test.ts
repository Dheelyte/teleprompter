import { splitWords } from '@/lib/text';

import {
  alignScore,
  buildScriptTokens,
  levenshtein,
  LOST_AFTER_MS,
  SILENCE_AFTER_MS,
  tokenSimilarity,
  VoiceMatcher,
} from '../matcher';
import { phoneticKey } from '../normalize';

const SCRIPT =
  'Good morning everyone and thank you for coming. Today I want to talk about why small teams ship better products. ' +
  'In 2026 we launched three apps with only five people. We did not have a big budget but we had focus. ' +
  'First we said no to almost everything. Every feature had to earn its place. ' +
  'Second we talked to our users every single week. Thank you for listening and thank you for your questions.';
const WORDS = splitWords(SCRIPT);
const idx = (w: string, from = 0) =>
  WORDS.findIndex((x, i) => i >= from && x.toLowerCase() === w.toLowerCase());

/** Reads words [from, to) aloud as growing partials; returns the last update. */
function read(
  m: VoiceMatcher,
  from: number,
  to: number,
  opts: { t0?: number; ms?: number; session?: number; prefix?: string[] } = {},
) {
  const spoken = [...(opts.prefix ?? [])];
  let t = opts.t0 ?? 0;
  let last = m.tick(t);
  for (let i = from; i < to; i++) {
    spoken.push(WORDS[i]!);
    t += opts.ms ?? 400;
    last = m.update(spoken.join(' '), t, opts.session ?? 0);
  }
  return { last, t, spoken };
}

describe('helpers', () => {
  it('levenshtein', () => {
    expect(levenshtein('kitten', 'sitting')).toBe(3);
    expect(levenshtein('', 'abc')).toBe(3);
    expect(levenshtein('same', 'same')).toBe(0);
  });
  it('token similarity: exact, fuzzy, phonetic, short words and numbers', () => {
    const sim = (a: string, b: string) => tokenSimilarity(a, phoneticKey(a), b, phoneticKey(b));
    expect(sim('budget', 'budget')).toBe(1);
    expect(sim('budget', 'budgets')).toBeGreaterThan(0.8);
    expect(sim('fone', 'phone')).toBeGreaterThanOrEqual(0.85);
    expect(sim('an', 'and')).toBe(0);
    expect(sim('2026', '2025')).toBe(0);
    expect(sim('budget', 'elephant')).toBe(0);
  });
  it('tokens carry display word indexes and line indexes', () => {
    const toks = buildScriptTokens("Don't stop. In 2026!", (w) => (w >= 2 ? 1 : 0));
    expect(toks.map((t) => [t.text, t.word, t.line])).toEqual([
      ['do', 0, 0],
      ['not', 0, 0],
      ['stop', 1, 0],
      ['in', 2, 1],
      ['2026', 3, 1],
    ]);
  });
  it('alignment scores 1 for an exact tail and less with gaps', () => {
    const toks = buildScriptTokens('one fish two fish red fish blue fish');
    const q = (s: string) => s.split(' ').map((text) => ({ text, key: phoneticKey(text) }));
    expect(alignScore(q('red fish'), toks, 5)).toBeCloseTo(1);
    expect(alignScore(q('red blue fish'), toks, 7)).toBeLessThan(1);
  });
});

describe('VoiceMatcher: normal reading', () => {
  it('follows steady reading word by word', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    const { last } = read(m, 0, 30);
    expect(last.targetWord).toBe(29);
    expect(last.status).toBe('tracking');
  });
  it('waits for two words before the first match', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    expect(m.update('good', 100).targetWord).toBeNull();
    expect(m.update('good morning', 400).targetWord).toBe(1);
  });
  it('reads to the very end', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    expect(read(m, 0, WORDS.length).last.targetWord).toBe(WORDS.length - 1);
  });
  it('is idle before any speech and silent after a pause, holding position', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    expect(m.tick(0).status).toBe('idle');
    const { t } = read(m, 0, 10);
    const later = m.tick(t + SILENCE_AFTER_MS + 100);
    expect(later.status).toBe('silent');
    expect(later.targetWord).toBe(9);
  });
  it('does not move when the same partial repeats', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    const { spoken, t } = read(m, 0, 8);
    const u = m.update(spoken.join(' '), t + 100);
    expect(u.moved).toBe(false);
    expect(u.targetWord).toBe(7);
  });
  it('survives partial revisions of the last word', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    read(m, 0, 10);
    m.update(WORDS.slice(0, 10).join(' ') + ' produ', 5000);
    const u = m.update(WORDS.slice(0, 11).join(' '), 5200);
    expect(u.targetWord).toBe(10);
  });
  it('survives revisions of earlier words in the partial', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    read(m, 0, 12);
    const revised = WORDS.slice(0, 13)
      .map((w, i) => (i === 3 ? 'end' : w))
      .join(' ');
    expect(m.update(revised, 6000).targetWord).toBe(12);
  });
  it('uses only the tail of a very long partial', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    const garbage = Array.from({ length: 200 }, () => 'blah').join(' ');
    read(m, 0, 5);
    const u = m.update(`${garbage} ${WORDS.slice(5, 11).join(' ')}`, 9000);
    expect(u.targetWord).toBe(10);
  });
});

describe('VoiceMatcher: session restarts', () => {
  it('keeps the cursor across a restart and continues', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    const a = read(m, 0, 15, { session: 0 });
    expect(a.last.targetWord).toBe(14);
    const first = m.update(WORDS[15]!, a.t + 500, 1);
    expect(first.targetWord).toBe(14);
    const b = read(m, 15, 25, { session: 1, t0: a.t + 500 });
    expect(b.last.targetWord).toBe(24);
  });
  it('treats a restarted transcript as new even if it is shorter', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    const a = read(m, 0, 20, { session: 0 });
    const u = m.update(`${WORDS[20]} ${WORDS[21]}`, a.t + 400, 1);
    expect(u.targetWord).toBe(21);
  });
});

describe('VoiceMatcher: skipped words', () => {
  it('skips one word', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    const words = WORDS.slice(0, 20).filter((_, i) => i !== 12);
    let u = m.tick(0);
    words.forEach((_, i) => (u = m.update(words.slice(0, i + 1).join(' '), (i + 1) * 400)));
    expect(u.targetWord).toBe(19);
  });
  it('skips a few words in a row', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    const a = read(m, 0, 10);
    const b = read(m, 13, 20, { prefix: a.spoken, t0: a.t });
    expect(b.last.targetWord).toBe(19);
  });
  it('skips a whole sentence ahead (wide search)', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    const a = read(m, 0, 20);
    const start = idx('first');
    const b = read(m, start, start + 6, { prefix: a.spoken, t0: a.t });
    expect(b.last.targetWord).toBe(start + 5);
  });
  it('jumps far ahead only with enough evidence', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    const a = read(m, 0, 10);
    const far = idx('questions');
    const u = m.update(`${a.spoken.join(' ')} your questions`, a.t + 400);
    expect(u.targetWord).toBe(9);
    expect(far).toBeGreaterThan(50);
  });
});

describe('VoiceMatcher: repeated phrases', () => {
  it('"thank you" early matches the first occurrence', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    expect(read(m, 0, 6).last.targetWord).toBe(5);
  });
  it('"thank you" late matches the later occurrence near the cursor', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    const start = idx('second');
    m.seekToWord(start);
    const end = idx('thank', start);
    const b = read(m, start, end + 2);
    expect(b.last.targetWord).toBe(end + 1);
  });
  it('the two "thank you for" at the end resolve in order', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    const first = idx('thank', idx('week'));
    const second = idx('thank', first + 1);
    m.seekToWord(first);
    expect(read(m, first, first + 4).last.targetWord).toBe(first + 3);
    expect(
      read(m, first + 4, second + 3, { prefix: WORDS.slice(first, first + 4), t0: 5000 }).last
        .targetWord,
    ).toBe(second + 2);
  });
  it('a repeated word ("we") does not cause jumps', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    const s = idx('we');
    m.seekToWord(s);
    const u = read(m, s, s + 4).last;
    expect(u.targetWord).toBe(s + 3);
  });
});

describe('VoiceMatcher: re-reading', () => {
  it('re-reading the last few words moves back a little', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    const a = read(m, 0, 20);
    const b = read(m, 16, 20, { prefix: a.spoken, t0: a.t });
    expect(b.last.targetWord).toBe(19);
    const c = read(m, 16, 18, { session: 1, t0: b.t });
    expect(c.last.targetWord).toBe(17);
  });
  it('re-reading a whole line goes back via the wide search', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    const a = read(m, 0, 30);
    const b = read(m, 18, 24, { session: 1, t0: a.t });
    expect(b.last.targetWord).toBe(23);
  });
  it('never jumps far back on weak evidence', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    const a = read(m, 0, 40);
    const u = m.update('good morning', a.t + 400, 1);
    expect(u.targetWord).toBe(39);
  });
});

describe('VoiceMatcher: ad-libs', () => {
  it('holds position during an ad-lib', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    const a = read(m, 0, 15);
    const adlib = 'and honestly that was a really hard year for all of us';
    const u = m.update(`${a.spoken.join(' ')} ${adlib}`, a.t + 2000);
    expect(u.targetWord).toBe(14);
  });
  it('reports lost after about 4 s of unmatched speech, then recovers', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    const a = read(m, 0, 15);
    const ad = 'so let me tell you a quick story about my cousin who lives in lagos'.split(' ');
    let t = a.t;
    const spoken = [...a.spoken];
    let u = m.tick(t);
    for (const w of ad) {
      spoken.push(w);
      t += 400;
      u = m.update(spoken.join(' '), t);
    }
    expect(t - a.t).toBeGreaterThan(LOST_AFTER_MS);
    expect(u.status).toBe('lost');
    expect(u.targetWord).toBe(14);
    const b = read(m, 15, 19, { prefix: spoken, t0: t });
    expect(b.last.status).toBe('tracking');
    expect(b.last.targetWord).toBe(18);
    expect(m.lostTrackingCount).toBe(1);
  });
  it('recovers within a few words after an ad-lib', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    const a = read(m, 0, 20);
    const pre = [...a.spoken, ...'you know what I mean right'.split(' ')];
    const b = read(m, 20, 23, { prefix: pre, t0: a.t + 2400 });
    expect(b.last.targetWord).toBe(22);
  });
  it('a short filler word does not move the cursor', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    const a = read(m, 0, 10);
    expect(m.update(`${a.spoken.join(' ')} um`, a.t + 300).targetWord).toBe(9);
  });
});

describe('VoiceMatcher: numbers', () => {
  it('matches "2026" read as "twenty twenty six"', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    const s = idx('in');
    m.seekToWord(s);
    const u = m.update('in twenty twenty six we launched', 1000);
    expect(u.targetWord).toBe(s + 3);
  });
  it('matches "2026" read as "two thousand and twenty six"', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    const s = idx('in');
    m.seekToWord(s);
    expect(m.update('in two thousand and twenty six we launched three', 1000).targetWord).toBe(
      s + 4,
    );
  });
  it('matches number words in the script against digits from the recogniser', () => {
    const m = VoiceMatcher.fromBody('We hired five people in three months.');
    expect(m.update('we hired 5 people in 3', 1000).targetWord).toBe(5);
  });
  it('matches written-out years in the script against digits', () => {
    const m = VoiceMatcher.fromBody('It all started in nineteen ninety nine with one idea.');
    expect(m.update('started in 1999 with one', 1000).targetWord).toBe(8);
  });
});

describe('VoiceMatcher: homophones and misrecognition', () => {
  it('their/there', () => {
    const m = VoiceMatcher.fromBody('They left their bags by the door.');
    expect(m.update('they left there bags by', 1000).targetWord).toBe(4);
  });
  it('to/too/two in context', () => {
    const m = VoiceMatcher.fromBody('We went to the market too early.');
    expect(m.update('we went too the market to early', 1000).targetWord).toBe(6);
  });
  it('a misheard word in the middle of a phrase', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    const s = idx('every', idx('first'));
    m.seekToWord(s);
    expect(m.update('every feature had to urn its place', 1000).targetWord).toBe(s + 6);
  });
  it('contractions in the script vs expanded speech', () => {
    const m = VoiceMatcher.fromBody("We didn't have a big budget.");
    expect(m.update('we did not have a big', 1000).targetWord).toBe(4);
  });
  it('expanded script vs contracted speech', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    const s = idx('did');
    m.seekToWord(s - 1);
    expect(m.update("we didn't have a big budget", 1000).targetWord).toBe(s + 5);
  });
  it('accents and capitals', () => {
    const m = VoiceMatcher.fromBody('Meet me at the café in Abéokuta tomorrow.');
    expect(m.update('meet me at the cafe in abeokuta', 1000).targetWord).toBe(6);
  });
});

describe('VoiceMatcher: script sizes', () => {
  it('empty script never matches', () => {
    const m = VoiceMatcher.fromBody('');
    expect(m.update('hello there', 100).targetWord).toBeNull();
  });
  it('one-word script', () => {
    const m = VoiceMatcher.fromBody('Hello.');
    expect(m.update('hello', 100).targetWord).toBe(0);
  });
  it('two-word script', () => {
    const m = VoiceMatcher.fromBody('Thank you.');
    expect(m.update('thank you', 100).targetWord).toBe(1);
  });
  it('very long script (10,000 words) stays fast and accurate', () => {
    const sentences = Array.from(
      { length: 1000 },
      (_, i) => `Point number ${i + 1} is about topic ${String.fromCharCode(97 + (i % 26))}lpha.`,
    );
    const body = sentences.join(' ');
    const m = VoiceMatcher.fromBody(body);
    expect(m.tokenCount).toBeGreaterThan(6000);
    const words = splitWords(body);
    const start = Date.now();
    const spoken: string[] = [];
    let u = m.tick(0);
    for (let i = 0; i < 400; i++) {
      spoken.push(words[i]!);
      u = m.update(spoken.slice(-30).join(' '), i * 400);
    }
    expect(u.targetWord).toBe(399);
    // Partials arrive every 100-300 ms; 20 ms per update leaves headroom on loaded CI machines (~2 ms when idle).
    expect((Date.now() - start) / 400).toBeLessThan(20);
  });
  it('seekToWord moves the cursor for a dragged scroll', () => {
    const m = VoiceMatcher.fromBody(SCRIPT);
    const s = idx('second');
    m.seekToWord(s);
    expect(read(m, s, s + 3).last.targetWord).toBe(s + 2);
  });
});
