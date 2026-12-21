import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

import { checkAccuracy, parseTimeline, replay, wordAt } from '../replay';
import { TimelineRecorder } from '../timelineRecorder';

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

describe('TimelineRecorder', () => {
  it('records relative times, drops repeated partials, and round-trips through the replay harness', () => {
    const r = new TimelineRecorder();
    r.start(1000);
    r.add('good', 0, false, 1400);
    r.add('good', 0, false, 1500);
    r.add('good morning', 0, false, 1800);
    r.add('good morning', 0, true, 1850);
    r.add('everyone', 1, false, 2600);
    const t = r.toTimeline('Good morning everyone, thank you.', { name: 'lab', locale: 'en-NG' });
    expect(t.events).toEqual([
      { t: 400, text: 'good', session: 0 },
      { t: 800, text: 'good morning', session: 0 },
      { t: 850, text: 'good morning', session: 0, final: true },
      { t: 1600, text: 'everyone', session: 1 },
    ]);
    const parsed = parseTimeline(JSON.parse(JSON.stringify(t)));
    expect(parsed).not.toBeNull();
    expect(wordAt(replay(parsed!), 2000)).toBe(1);
  });
});
