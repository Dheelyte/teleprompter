/**
 * Replay harness: feeds a recorded transcript timeline (JSON, as exported by
 * the Lab) through the matcher and reports where it thought the reader was.
 * Used by tests with __fixtures__/*.json and to tune the constants.
 */
import { VoiceMatcher, type MatchStatus } from './matcher';

export type TimelineEvent = {
  /** ms since the start of the reading */
  t: number;
  /** the full current partial/final transcript of this recogniser session */
  text: string;
  session?: number;
  final?: boolean;
};

export type Timeline = {
  version: 1;
  name?: string;
  locale?: string;
  script: string;
  events: TimelineEvent[];
  /** Optional ground truth: the display word being read at time t. */
  checks?: { t: number; word: number; tolerance?: number }[];
};

export type ReplayPoint = { t: number; word: number | null; status: MatchStatus };

export function replay(timeline: Timeline, tickMs = 250): ReplayPoint[] {
  const m = VoiceMatcher.fromBody(timeline.script);
  const out: ReplayPoint[] = [];
  const events = [...timeline.events].sort((a, b) => a.t - b.t);
  const end = (events.at(-1)?.t ?? 0) + 6000;
  let i = 0;
  for (let t = 0; t <= end; t += tickMs) {
    let last = null;
    while (i < events.length && events[i]!.t <= t) {
      const e = events[i]!;
      last = m.update(e.text, e.t, e.session ?? 0);
      i++;
    }
    const u = last ?? m.tick(t);
    out.push({ t, word: u.targetWord, status: u.status });
  }
  return out;
}

export function wordAt(points: readonly ReplayPoint[], t: number): number | null {
  let w: number | null = null;
  for (const p of points) {
    if (p.t > t) break;
    w = p.word;
  }
  return w;
}

/** Share of checks within tolerance (default ±3 words). */
export function checkAccuracy(timeline: Timeline, points: readonly ReplayPoint[]): number {
  const checks = timeline.checks ?? [];
  if (checks.length === 0) return 1;
  const ok = checks.filter((c) => {
    const w = wordAt(points, c.t);
    return w !== null && Math.abs(w - c.word) <= (c.tolerance ?? 3);
  }).length;
  return ok / checks.length;
}

export function parseTimeline(input: unknown): Timeline | null {
  if (typeof input !== 'object' || input === null) return null;
  const o = input as Record<string, unknown>;
  if (o.version !== 1 || typeof o.script !== 'string' || !Array.isArray(o.events)) return null;
  const events: TimelineEvent[] = [];
  for (const e of o.events as unknown[]) {
    if (typeof e !== 'object' || e === null) return null;
    const r = e as Record<string, unknown>;
    if (typeof r.t !== 'number' || typeof r.text !== 'string') return null;
    events.push({
      t: r.t,
      text: r.text,
      session: typeof r.session === 'number' ? r.session : undefined,
      final: typeof r.final === 'boolean' ? r.final : undefined,
    });
  }
  return { ...(o as Timeline), events };
}
