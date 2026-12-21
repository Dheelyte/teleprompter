/**
 * Normalisation shared by the script and the transcript, so both sides reach
 * the same canonical tokens:
 * - lowercase, Unicode NFKD with accents removed, punctuation stripped;
 * - contractions expanded ("don't" → "do not");
 * - numbers canonicalised to digits, whether written as digits ("2026",
 *   "1,000") or as words ("twenty twenty six", "two thousand and twenty six").
 *
 * Each canonical token remembers which source word it came from, so the
 * matcher can report a word index the prompter understands.
 */

export type NormToken = { text: string; source: number };

const CONTRACTIONS: Record<string, string[]> = {
  "can't": ['can', 'not'],
  cannot: ['can', 'not'],
  "won't": ['will', 'not'],
  "shan't": ['shall', 'not'],
  "ain't": ['is', 'not'],
  "i'm": ['i', 'am'],
  "let's": ['let', 'us'],
  "it's": ['it', 'is'],
  "that's": ['that', 'is'],
  "there's": ['there', 'is'],
  "here's": ['here', 'is'],
  "what's": ['what', 'is'],
  "who's": ['who', 'is'],
  "where's": ['where', 'is'],
  "how's": ['how', 'is'],
  "he's": ['he', 'is'],
  "she's": ['she', 'is'],
  "y'all": ['you', 'all'],
  gonna: ['going', 'to'],
  wanna: ['want', 'to'],
  gotta: ['got', 'to'],
};

const SUFFIXES: [string, string][] = [
  ["n't", 'not'],
  ["'re", 'are'],
  ["'ve", 'have'],
  ["'ll", 'will'],
  ["'d", 'would'],
  ["'m", 'am'],
];

/**
 * Words that sound alike and that recognisers swap. Both sides map to one
 * spelling. Kept short on purpose: anything else is left to fuzzy matching.
 */
const HOMOPHONES: Record<string, string> = {
  their: 'there',
  theyre: 'there',
  too: 'to',
  hear: 'here',
  write: 'right',
  rite: 'right',
  knew: 'new',
  know: 'no',
  whose: 'who is',
  weather: 'whether',
  wether: 'whether',
  its: 'it is',
  okay: 'ok',
  alright: 'all right',
};

const UNITS: Record<string, number> = {
  zero: 0,
  oh: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
};
const TENS: Record<string, number> = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fourty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};
const SCALES: Record<string, number> = {
  hundred: 100,
  thousand: 1000,
  million: 1_000_000,
  billion: 1_000_000_000,
};
const ORDINALS: Record<string, string> = {
  first: '1',
  second: '2',
  third: '3',
  fourth: '4',
  fifth: '5',
  sixth: '6',
  seventh: '7',
  eighth: '8',
  ninth: '9',
  tenth: '10',
};

/** Lowercase, NFKD without accents, unify apostrophes. */
export function foldWord(word: string): string {
  return word
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/[\u2018\u2019\u02bc\u0060\u00b4]/g, "'");
}

function expandContraction(w: string): string[] {
  const whole = CONTRACTIONS[w];
  if (whole) return whole;
  for (const [suffix, full] of SUFFIXES) {
    if (w.length > suffix.length && w.endsWith(suffix)) {
      const stem = w.slice(0, -suffix.length);
      // "don't" → "do not", "isn't" → "is not"
      return [stem, full];
    }
  }
  // Possessive or unknown 's: keep the word, drop the apostrophe.
  return [w.replace(/'/g, '')];
}

/** Splits one folded word into bare word pieces: letters/digits only. */
function pieces(folded: string): string[] {
  const out: string[] = [];
  // "50%" → "50 percent", "&" → "and"
  const spaced = folded
    .replace(/%/g, ' percent ')
    .replace(/&/g, ' and ')
    .replace(/(\d),(?=\d{3}\b)/g, '$1');
  for (const raw of spaced.split(/\s+/)) {
    const cleaned = raw.replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, '');
    if (!cleaned) continue;
    for (const part of expandContraction(cleaned)) {
      const bare = part.replace(/[^\p{L}\p{N}]+/gu, '');
      if (!bare) continue;
      // "1st" → "1", "21st" → "21"
      const ord = /^(\d+)(st|nd|rd|th)$/.exec(bare);
      const word = ord ? ord[1]! : (ORDINALS[bare] ?? bare);
      const homophone = HOMOPHONES[word];
      if (homophone) out.push(...homophone.split(' '));
      else out.push(word);
    }
  }
  return out;
}

const isNumberWord = (w: string) => w in UNITS || w in TENS || w in SCALES;

/**
 * Folds a run of number words into digits.
 * - With scale words: additive ("two thousand and twenty six" → 2026).
 * - Without: groups under 100 are concatenated, later groups padded to two
 *   digits ("twenty twenty six" → 2026, "nineteen oh five" → 1905); a run of
 *   single digits is read digit by digit ("one two three" → 123).
 */
export function foldNumberRun(words: readonly string[]): string {
  const hasScale = words.some((w) => w in SCALES);
  if (hasScale) {
    let total = 0;
    let current = 0;
    for (const w of words) {
      if (w in UNITS) current += UNITS[w]!;
      else if (w in TENS) current += TENS[w]!;
      else if (w === 'hundred') current = (current || 1) * 100;
      else if (w in SCALES) {
        total += (current || 1) * SCALES[w]!;
        current = 0;
      }
    }
    return String(total + current);
  }
  const groups: string[] = [];
  let cur: string | null = null;
  for (const w of words) {
    if (w in TENS) {
      if (cur !== null) groups.push(cur);
      cur = String(TENS[w]);
    } else if (w in UNITS) {
      const v = UNITS[w]!;
      const isZero = w === 'oh' || w === 'zero';
      if (cur !== null && /^[2-9]0$/.test(cur) && v > 0 && v < 10) cur = String(Number(cur) + v);
      // "oh five" → "05"
      else if (cur === '0' && !isZero && v < 10) cur = `0${v}`;
      else {
        if (cur !== null) groups.push(cur);
        cur = String(v);
      }
    }
  }
  if (cur !== null) groups.push(cur);
  if (groups.every((g) => g.length === 1)) return groups.join('');
  return groups.map((g, i) => (i === 0 ? g : g.padStart(2, '0'))).join('');
}

/**
 * Normalises a list of source words (script words, or transcript words) into
 * canonical tokens, each pointing back at its source word.
 */
export function normalizeWords(words: readonly string[]): NormToken[] {
  const flat: NormToken[] = [];
  words.forEach((w, source) => {
    for (const p of pieces(foldWord(w))) flat.push({ text: p, source });
  });
  const out: NormToken[] = [];
  for (let i = 0; i < flat.length;) {
    const t = flat[i]!;
    // "a hundred" → 100
    const startsRun =
      isNumberWord(t.text) ||
      (t.text === 'a' && flat[i + 1]?.text !== undefined && flat[i + 1]!.text in SCALES);
    if (!startsRun || (t.text === 'oh' && !isRunContinuation(flat, i))) {
      out.push(t);
      i++;
      continue;
    }
    const run: string[] = [];
    let j = i;
    while (j < flat.length) {
      const w = flat[j]!.text;
      if (isNumberWord(w) || (w === 'a' && j === i)) run.push(w === 'a' ? 'one' : w);
      // "and" only inside a run that already has a scale word and continues with a number.
      else if (
        w === 'and' &&
        run.some((r) => r in SCALES) &&
        flat[j + 1] &&
        isNumberWord(flat[j + 1]!.text)
      ) {
        // skip
      } else break;
      j++;
    }
    out.push({ text: foldNumberRun(run), source: t.source });
    i = j;
  }
  return out;
}

/** A leading "oh" is a word ("Oh, hello"); after a number word it's a zero ("nineteen oh five"). */
function isRunContinuation(flat: readonly NormToken[], i: number): boolean {
  const prev = flat[i - 1]?.text;
  return prev !== undefined && isNumberWord(prev) && prev !== 'oh';
}

/** Normalises free text (a transcript) by whitespace. */
export function normalizeText(text: string): NormToken[] {
  return normalizeWords(text.split(/\s+/).filter(Boolean));
}

/**
 * A cheap phonetic key (a reduced Metaphone): catches recogniser spellings
 * like "colour/color", "fone/phone", "nite/night".
 */
export function phoneticKey(word: string): string {
  if (/^\d+$/.test(word)) return word;
  let w = word
    .replace(/^kn|^gn|^pn|^wr/, (m) => m[1]!)
    .replace(/ph/g, 'f')
    .replace(/gh(?![aeiou])/g, '')
    .replace(/ck/g, 'k')
    .replace(/q/g, 'k')
    .replace(/x/g, 'ks')
    .replace(/c(?=[iey])/g, 's')
    .replace(/c/g, 'k')
    .replace(/z/g, 's')
    .replace(/dg/g, 'j')
    .replace(/th/g, '0')
    .replace(/sh/g, 'x')
    .replace(/w(?![aeiou])/g, '')
    .replace(/y(?![aeiou])/g, '');
  const first = w[0] ?? '';
  w = first + w.slice(1).replace(/[aeiouy]/g, '');
  return w.replace(/(.)\1+/g, '$1');
}
