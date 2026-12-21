import { migrate } from '@/db';
import { createTestDb } from '@/db/testing/nodeDb';

import { DEFAULT_LAYOUTS, DEFAULT_READING } from '../model';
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
});
