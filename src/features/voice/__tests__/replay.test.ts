import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

import { checkAccuracy, parseTimeline, replay, wordAt } from '../replay';

const DIR = join(__dirname, '..', '__fixtures__');
const fixtures = readdirSync(DIR)
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({
    file: f,
    timeline: parseTimeline(JSON.parse(readFileSync(join(DIR, f), 'utf8'))),
  }));

/** Go/no-go asks for ≥90% tracking; synthetic fixtures must clear it comfortably. */
const MIN_ACCURACY = 0.9;

describe('replay harness', () => {
  it('finds fixtures', () => {
    expect(fixtures.length).toBeGreaterThanOrEqual(5);
  });
  it.each(fixtures.map((f) => [f.file, f.timeline] as const))(
    '%s tracks ≥90%% of checks',
    (_file, timeline) => {
      expect(timeline).not.toBeNull();
      const points = replay(timeline!);
      expect(checkAccuracy(timeline!, points)).toBeGreaterThanOrEqual(MIN_ACCURACY);
    },
  );
  it('recovers within 5 s after the ad-lib', () => {
    const t = fixtures.find((f) => f.file === 'synthetic-adlib.json')!.timeline!;
    const points = replay(t);
    const after = t.checks!.find((c) => c.word >= 48)!;
    expect(Math.abs((wordAt(points, after.t) ?? -99) - after.word)).toBeLessThanOrEqual(3);
  });
  it('rejects malformed timelines', () => {
    expect(parseTimeline(null)).toBeNull();
    expect(parseTimeline({ version: 2, script: '', events: [] })).toBeNull();
    expect(parseTimeline({ version: 1, script: 'x', events: [{ t: 'a', text: 1 }] })).toBeNull();
    expect(parseTimeline({ version: 1, script: 'x', events: [] })).toEqual({
      version: 1,
      script: 'x',
      events: [],
    });
  });
});
