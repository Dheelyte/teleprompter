/**
 * Voice matcher: follows a reader through the script from recogniser partial
 * results. Plain TypeScript, no React, runs on the JS thread; only its target
 * word crosses to the UI thread (which scrolls there smoothly).
 *
 * How it works:
 * - The script becomes canonical tokens (normalize.ts), each with its display
 *   word index (and line index, if the caller supplies a mapper).
 * - On each partial result, only the last few transcript tokens are used:
 *   recognisers revise earlier words, and sessions restart.
 * - Candidate end positions in a window around the cursor are scored by a
 *   small alignment (fuzzy token similarity, gaps for skipped or extra
 *   words), minus a penalty for distance from the cursor.
 * - The cursor moves only above a confidence threshold, never far backwards.
 *   With no match for LOST_AFTER_MS while speech is arriving (ad-lib), the
 *   position holds and the status becomes 'lost' ("Listening…").
 * - If nothing matches nearby, a wider window is searched with a stricter
 *   threshold (the reader skipped ahead or went back to re-read).
 */
import { splitWords } from '@/lib/text';

import { normalizeText, normalizeWords, phoneticKey } from './normalize';

// ---- Tunable constants (tuned with the replay harness, __fixtures__) ----
/** Transcript tokens used per update: the newest partial's tail. */
export const QUERY_MAX_TOKENS = 6;
export const QUERY_MIN_TOKENS = 2;
/** Normal search window around the cursor, in tokens. */
export const WINDOW_BACK = 5;
export const WINDOW_AHEAD = 40;
/** Wide search when nothing matches nearby. */
export const WIDE_BACK = 30;
export const WIDE_AHEAD = 400;
export const WIDE_MIN_TOKENS = 4;
/** Minimum normalised alignment score to move the cursor. */
export const ACCEPT_THRESHOLD = 0.6;
export const WIDE_ACCEPT_THRESHOLD = 0.82;
/** Penalty for distance from the cursor, at the edge of the normal window. */
export const PROXIMITY_WEIGHT = 0.15;
/** Backward moves cost this much more than forward ones. */
export const BACKWARD_COST = 1.5;
/** Alignment gap costs. */
export const EXTRA_WORD_COST = 0.4; // a transcript word not in the script (ad-lib, misrecognition)
export const SKIPPED_WORD_COST = 0.3; // a script word the reader skipped
export const LEADING_EXTRA_COST = 0.25; // unmatched words at the start of the query tail
export const MISMATCH_COST = 0.5;
/** Extra script words allowed inside one alignment. */
export const MAX_SKIP_IN_ALIGNMENT = 3;
/** Token similarity below this counts as a mismatch. */
export const MIN_TOKEN_SIMILARITY = 0.5;
export const PHONETIC_SIMILARITY = 0.85;
/** No match for this long while words keep arriving → 'lost'. */
export const LOST_AFTER_MS = 4000;
/**
 * After an ad-lib the tail still holds ad-lib words, so shorter tails are also
 * tried (down to this many tokens), at a discount so that full tails win.
 */
export const RECOVERY_MIN_TOKENS = 3;
export const SHORT_TAIL_DISCOUNT = 0.15;
/** No new words for this long → 'silent' (hold still). */
export const SILENCE_AFTER_MS = 1500;

export type ScriptToken = { text: string; key: string; word: number; line: number };
export type MatchStatus = 'idle' | 'tracking' | 'lost' | 'silent';
export type MatchUpdate = {
  /** Display word index currently being read, or null before the first match. */
  targetWord: number | null;
  targetLine: number | null;
  status: MatchStatus;
  /** True when this update moved the cursor. */
  moved: boolean;
  score: number;
};

export function buildScriptTokens(
  body: string,
  lineForWord: (word: number) => number = () => 0,
): ScriptToken[] {
  const words = splitWords(body);
  return normalizeWords(words).map((t) => ({
    text: t.text,
    key: phoneticKey(t.text),
    word: t.source,
    line: lineForWord(t.source),
  }));
}

/** Levenshtein distance with early exit, for short words. */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(
        prev[j]! + 1,
        cur[j - 1]! + 1,
        prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    prev = cur;
  }
  return prev[b.length]!;
}

export function tokenSimilarity(a: string, aKey: string, b: string, bKey: string): number {
  if (a === b) return 1;
  // Numbers and very short words must match exactly.
  if (/^\d+$/.test(a) || /^\d+$/.test(b)) return 0;
  if (a.length <= 2 || b.length <= 2) return 0;
  const ratio = 1 - levenshtein(a, b) / Math.max(a.length, b.length);
  const phon = aKey.length > 1 && aKey === bKey ? PHONETIC_SIMILARITY : 0;
  const sim = Math.max(ratio, phon);
  return sim >= MIN_TOKEN_SIMILARITY ? sim : 0;
}

type Query = { text: string; key: string }[];

type SimFn = (queryIndex: number, scriptIndex: number) => number;

/**
 * Alignment of query[from..] to the script, anchored at script index `end` and
 * at the query's last token. Returns a score normalised by the number of query
 * tokens used (1 = every token matched exactly).
 */
export function alignScore(
  query: Query,
  script: readonly ScriptToken[],
  end: number,
  from = 0,
  sim: SimFn = (qi, j) => {
    const q = query[qi]!;
    const t = script[j]!;
    return tokenSimilarity(q.text, q.key, t.text, t.key);
  },
): number {
  const k = query.length - from;
  if (k <= 0) return 0;
  const span = Math.min(end + 1, k + MAX_SKIP_IN_ALIGNMENT);
  const start = end - span + 1;
  // D[i][j]: best score aligning query[from..from+i) with script[start..start+j), both consumed.
  let prev = new Array<number>(span + 1).fill(0); // leading script words are free
  for (let i = 1; i <= k; i++) {
    const cur = new Array<number>(span + 1);
    cur[0] = prev[0]! - LEADING_EXTRA_COST;
    for (let j = 1; j <= span; j++) {
      const v = sim(from + i - 1, start + j - 1);
      cur[j] = Math.max(
        prev[j - 1]! + (v > 0 ? v : -MISMATCH_COST),
        prev[j]! - EXTRA_WORD_COST,
        cur[j - 1]! - SKIPPED_WORD_COST,
      );
    }
    prev = cur;
  }
  return prev[span]! / k;
}

export type MatcherOptions = { now?: () => number };

export class VoiceMatcher {
  private readonly tokens: readonly ScriptToken[];
  /** Index of the next script token expected (one past the last matched). */
  private cursor = 0;
  private matchedOnce = false;
  private lastMatchAt = 0;
  private lastWordsAt = 0;
  private lastQuery = '';
  private session: string | number | null = null;
  private lostCount = 0;
  private wasLost = false;

  constructor(tokens: readonly ScriptToken[]) {
    this.tokens = tokens;
  }

  static fromBody(body: string, lineForWord?: (word: number) => number): VoiceMatcher {
    return new VoiceMatcher(buildScriptTokens(body, lineForWord));
  }

  get tokenCount(): number {
    return this.tokens.length;
  }

  /** Times tracking was lost this session (anonymous tuning analytics). */
  get lostTrackingCount(): number {
    return this.lostCount;
  }

  /** Moves the cursor (e.g. the user dragged the text). */
  seekToWord(word: number): void {
    const i = this.tokens.findIndex((t) => t.word >= word);
    this.cursor = i < 0 ? this.tokens.length : i;
    this.matchedOnce = this.cursor > 0;
  }

  /**
   * Feed the newest partial (or final) transcript of the current recogniser
   * session. `session` changes when the recogniser restarts: the transcript
   * starts over, the cursor stays.
   */
  update(transcript: string, now: number, session: string | number = 0): MatchUpdate {
    if (session !== this.session) {
      this.session = session;
      this.lastQuery = '';
    }
    const all = normalizeText(transcript);
    const tail = all
      .slice(-QUERY_MAX_TOKENS)
      .map((t) => ({ text: t.text, key: phoneticKey(t.text) }));
    const queryKey = tail.map((t) => t.text).join(' ');
    if (queryKey !== this.lastQuery && tail.length > 0) {
      this.lastWordsAt = now;
      if (!this.matchedOnce && this.lastMatchAt === 0) this.lastMatchAt = now;
    }
    const changed = queryKey !== this.lastQuery;
    this.lastQuery = queryKey;

    let moved = false;
    let score = 0;
    if (changed && tail.length >= Math.min(QUERY_MIN_TOKENS, this.tokens.length)) {
      const best = this.search(tail);
      score = best?.score ?? 0;
      if (best) {
        const next = best.end + 1;
        moved = next !== this.cursor;
        this.cursor = next;
        this.matchedOnce = true;
        this.lastMatchAt = now;
      }
    }
    return this.snapshot(now, moved, score);
  }

  /** Call regularly (e.g. every 250 ms) so silence and lost tracking show up without new words. */
  tick(now: number): MatchUpdate {
    return this.snapshot(now, false, 0);
  }

  private snapshot(now: number, moved: boolean, score: number): MatchUpdate {
    const status = this.status(now);
    if (status === 'lost' && !this.wasLost) this.lostCount++;
    this.wasLost = status === 'lost';
    const tok = this.matchedOnce ? this.tokens[Math.max(0, this.cursor - 1)] : undefined;
    return { targetWord: tok?.word ?? null, targetLine: tok?.line ?? null, status, moved, score };
  }

  private status(now: number): MatchStatus {
    if (this.lastWordsAt === 0) return 'idle';
    if (now - this.lastWordsAt > SILENCE_AFTER_MS) return 'silent';
    if (now - this.lastMatchAt > LOST_AFTER_MS) return 'lost';
    return 'tracking';
  }

  private search(query: Query): { end: number; score: number } | null {
    const n = this.tokens.length;
    const cache = new Map<number, number>();
    const sim: SimFn = (qi, j) => {
      const key = qi * n + j;
      let v = cache.get(key);
      if (v === undefined) {
        const q = query[qi]!;
        const t = this.tokens[j]!;
        v = tokenSimilarity(q.text, q.key, t.text, t.key);
        cache.set(key, v);
      }
      return v;
    };
    const near = this.bestIn(
      query,
      sim,
      WINDOW_BACK,
      WINDOW_AHEAD,
      ACCEPT_THRESHOLD,
      RECOVERY_MIN_TOKENS,
    );
    if (near) return near;
    if (query.length < Math.min(WIDE_MIN_TOKENS, n)) return null;
    return this.bestIn(query, sim, WIDE_BACK, WIDE_AHEAD, WIDE_ACCEPT_THRESHOLD, WIDE_MIN_TOKENS);
  }

  /** Best score for a candidate end: the full tail, or a shorter tail at a discount. */
  private scoreAt(query: Query, sim: SimFn, end: number, minTail: number): number {
    let best = alignScore(query, this.tokens, end, 0, sim);
    for (let from = 1; query.length - from >= minTail; from++) {
      best = Math.max(best, alignScore(query, this.tokens, end, from, sim) - SHORT_TAIL_DISCOUNT);
    }
    return best;
  }

  private bestIn(
    query: Query,
    sim: SimFn,
    back: number,
    ahead: number,
    threshold: number,
    minTail: number,
  ): { end: number; score: number } | null {
    const n = this.tokens.length;
    if (n === 0) return null;
    // `expected` is where the last query token would land if reading continued normally.
    const expected = this.cursor - 1;
    const lo = Math.max(0, expected - back);
    const hi = Math.min(n - 1, this.cursor + ahead);
    let best: { end: number; score: number; combined: number } | null = null;
    for (let end = lo; end <= hi; end++) {
      const score = this.scoreAt(query, sim, end, Math.min(minTail, query.length));
      if (score < threshold) continue;
      const d = end - expected;
      const penalty =
        d >= 0
          ? (PROXIMITY_WEIGHT * d) / Math.max(1, WINDOW_AHEAD)
          : (PROXIMITY_WEIGHT * BACKWARD_COST * -d) / Math.max(1, WINDOW_BACK);
      const combined = score - penalty;
      if (!best || combined > best.combined) best = { end, score, combined };
    }
    return best ? { end: best.end, score: best.score } : null;
  }
}
