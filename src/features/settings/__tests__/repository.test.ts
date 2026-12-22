import { migrate } from '@/db';
import { createTestDb } from '@/db/testing/nodeDb';

import { DEFAULT_LAYOUTS, DEFAULT_READING, DEFAULT_RECORDER } from '../model';
import { createSettingsRepository } from '../repository';

jest.mock('expo-sqlite', () => ({}));

async function setup() {
  const db = createTestDb();
  await migrate(db);
  return { db, repo: createSettingsRepository(db) };
}

describe('settings repository', () => {
  it('returns defaults when nothing is stored', async () => {
    const { repo } = await setup();
    expect(await repo.getReading()).toEqual(DEFAULT_READING);
    expect(await repo.getLayout('back')).toEqual(DEFAULT_LAYOUTS.back);
  });

  it('round-trips and upserts', async () => {
    const { repo } = await setup();
    await repo.setReading({ ...DEFAULT_READING, speedWpm: 180 });
    await repo.setReading({ ...DEFAULT_READING, speedWpm: 200 });
    expect((await repo.getReading()).speedWpm).toBe(200);
    await repo.setLayout('front', { ...DEFAULT_LAYOUTS.front, fontSize: 50 });
    expect((await repo.getLayout('front')).fontSize).toBe(50);
    expect((await repo.getLayout('back')).fontSize).toBe(28);
  });

  it('survives corrupted JSON', async () => {
    const { db, repo } = await setup();
    await db.run("INSERT INTO settings (key, json) VALUES ('reading', '{not json')");
    await db.run(
      "INSERT INTO settings (key, json) VALUES ('layout:front', '{\"fontSize\": 9999}')",
    );
    expect(await repo.getReading()).toEqual(DEFAULT_READING);
    expect((await repo.getLayout('front')).fontSize).toBe(96);
  });

  it('stores and clears script overrides', async () => {
    const { repo } = await setup();
    await repo.setScriptOverrides('s1', { layout: { promptOnly: { mirror: true } } });
    expect(await repo.getScriptOverrides('s1')).toEqual({
      layout: { promptOnly: { mirror: true } },
    });
    await repo.clearScriptOverrides('s1');
    expect(await repo.getScriptOverrides('s1')).toEqual({});
  });

  it('resets every setting to its default but keeps scripts, onboarding and caches', async () => {
    const { db, repo } = await setup();
    await repo.setReading({ ...DEFAULT_READING, speedWpm: 220, countdownSec: 10 });
    await repo.setLayout('front', { ...DEFAULT_LAYOUTS.front, fontSize: 60 });
    await repo.setLayout('promptOnly', { ...DEFAULT_LAYOUTS.promptOnly, mirror: true });
    await repo.setRecorder({ ...DEFAULT_RECORDER, autoStopAtEnd: true, camera: 'back' });
    await repo.setScriptOverrides('s1', { reading: { speedWpm: 90 } });
    await repo.setAppPrefs({ onboarded: true, analyticsOptIn: true });
    await repo.writeRaw('flags', { voicePromptOnly: true });
    await db.run(
      "INSERT INTO scripts (id, title, body, search_text, created_at, updated_at, word_count) VALUES ('s1', 'Keep', 'Me', 'keep me', 1, 1, 1)",
    );

    await repo.resetAll();

    expect(await repo.getReading()).toEqual(DEFAULT_READING);
    expect(await repo.getLayout('front')).toEqual(DEFAULT_LAYOUTS.front);
    expect(await repo.getLayout('promptOnly')).toEqual(DEFAULT_LAYOUTS.promptOnly);
    expect(await repo.getRecorder()).toEqual(DEFAULT_RECORDER);
    expect(await repo.getScriptOverrides('s1')).toEqual({});
    expect(await repo.getAppPrefs()).toEqual({ onboarded: true, analyticsOptIn: false });
    expect(await repo.readRaw('flags')).toEqual({ voicePromptOnly: true });
    expect(await db.all('SELECT id FROM scripts')).toEqual([{ id: 's1' }]);
  });
});
