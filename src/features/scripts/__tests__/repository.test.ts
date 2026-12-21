import { migrate } from '@/db';
import { createTestDb } from '@/db/testing/nodeDb';

import { createScriptsRepository, PURGE_AFTER_MS } from '../repository';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'unused' }));

async function setup() {
  const db = createTestDb();
  await migrate(db);
  let t = 1_000_000;
  let n = 0;
  const clock = { advance: (ms: number) => (t += ms) };
  const repo = createScriptsRepository(db, { now: () => t, uuid: () => `id-${++n}` });
  return { db, repo, clock };
}

describe('scripts repository', () => {
  it('discards a script with no title and no text, and nothing else', async () => {
    const { db, repo } = await setup();
    const blank = await repo.create({ title: '' });
    const spaces = await repo.create({ title: '  ', body: '\n ' });
    const titled = await repo.create({ title: 'Notes' });
    const withText = await repo.create({ title: '', body: 'Hello' });
    const recorded = await repo.create({ title: '' });
    await db.run(
      `INSERT INTO recordings (id, script_id, file_uri, created_at) VALUES ('r1', ?, 'file:///r1.mp4', 1)`,
      [recorded.id],
    );
    expect(await repo.discardIfEmpty(blank.id)).toBe(true);
    expect(await repo.discardIfEmpty(spaces.id)).toBe(true);
    expect(await repo.discardIfEmpty(titled.id)).toBe(false);
    expect(await repo.discardIfEmpty(withText.id)).toBe(false);
    expect(await repo.discardIfEmpty(recorded.id)).toBe(false);
    expect(await repo.get(blank.id)).toBeNull();
    // Gone for good: not in Recently deleted.
    expect(await repo.listDeleted()).toEqual([]);
    expect((await repo.list()).map((s) => s.id).sort()).toEqual(
      [titled.id, withText.id, recorded.id].sort(),
    );
  });

  it('creates and reads a script with derived fields', async () => {
    const { repo } = await setup();
    const s = await repo.create({ title: 'Hello', body: 'one two three' });
    expect(s).toMatchObject({ id: 'id-1', title: 'Hello', wordCount: 3, deletedAt: null });
    expect(await repo.get('id-1')).toEqual(s);
  });

  it('updates body, word count and updated_at', async () => {
    const { repo, clock } = await setup();
    const s = await repo.create({ title: 'A', body: 'x' });
    clock.advance(10);
    expect(await repo.update(s.id, { body: 'a b c d' })).toBe(true);
    const after = await repo.get(s.id);
    expect(after?.wordCount).toBe(4);
    expect(after?.updatedAt).toBe(s.updatedAt + 10);
  });

  it('skips no-op updates and reports missing scripts', async () => {
    const { repo, clock } = await setup();
    const s = await repo.create({ title: 'A', body: 'x' });
    clock.advance(10);
    await repo.update(s.id, { body: 'x' });
    expect((await repo.get(s.id))?.updatedAt).toBe(s.updatedAt);
    expect(await repo.update('nope', { body: 'y' })).toBe(false);
  });

  it('lists by last opened, newest first', async () => {
    const { repo, clock } = await setup();
    const a = await repo.create({ title: 'A' });
    clock.advance(1);
    const b = await repo.create({ title: 'B' });
    clock.advance(1);
    await repo.markOpened(a.id);
    expect((await repo.list()).map((s) => s.id)).toEqual([a.id, b.id]);
  });

  it('searches without accents or tone marks', async () => {
    const { repo } = await setup();
    await repo.create({ title: 'Ẹ̀kọ́ àkọ́kọ́', body: 'Ọjà Ìbàdàn' });
    await repo.create({ title: 'Café', body: 'résumé' });
    await repo.create({ title: 'ɗaki', body: '' });
    expect((await repo.list('eko')).map((s) => s.title)).toEqual(['Ẹ̀kọ́ àkọ́kọ́']);
    expect((await repo.list('ọjà')).length).toBe(1);
    expect((await repo.list('RESUME')).map((s) => s.title)).toEqual(['Café']);
    expect((await repo.list('daki')).length).toBe(1);
    expect((await repo.list('zzz')).length).toBe(0);
  });

  it('treats % and _ in queries literally', async () => {
    const { repo } = await setup();
    await repo.create({ title: '100% sure', body: '' });
    await repo.create({ title: '100 percent', body: '' });
    expect((await repo.list('100%')).map((s) => s.title)).toEqual(['100% sure']);
  });

  it('soft deletes, restores and hides deleted scripts', async () => {
    const { repo } = await setup();
    const s = await repo.create({ title: 'A' });
    await repo.softDelete(s.id);
    expect(await repo.list()).toHaveLength(0);
    expect((await repo.listDeleted()).map((x) => x.id)).toEqual([s.id]);
    await repo.restore(s.id);
    expect(await repo.list()).toHaveLength(1);
    expect(await repo.listDeleted()).toHaveLength(0);
  });

  it('deletes permanently only from Recently deleted', async () => {
    const { repo } = await setup();
    const s = await repo.create({ title: 'A' });
    await repo.deletePermanently(s.id);
    expect(await repo.get(s.id)).not.toBeNull();
    await repo.softDelete(s.id);
    await repo.deletePermanently(s.id);
    expect(await repo.get(s.id)).toBeNull();
  });

  it('purges scripts deleted more than 30 days ago', async () => {
    const { repo, clock } = await setup();
    const old = await repo.create({ title: 'old' });
    const recent = await repo.create({ title: 'recent' });
    await repo.softDelete(old.id);
    clock.advance(PURGE_AFTER_MS - 1000);
    await repo.softDelete(recent.id);
    clock.advance(2000);
    expect(await repo.purgeExpired()).toBe(1);
    expect(await repo.get(old.id)).toBeNull();
    expect(await repo.get(recent.id)).not.toBeNull();
  });

  it('keeps recordings when a script is purged (script_id set to NULL)', async () => {
    const { db, repo } = await setup();
    const s = await repo.create({ title: 'A' });
    await db.run(
      "INSERT INTO recordings (id, script_id, file_uri, created_at) VALUES ('r1', ?, 'file:///x.mp4', 1)",
      [s.id],
    );
    await repo.softDelete(s.id);
    await repo.deletePermanently(s.id);
    const rec = await db.first<{ script_id: string | null }>(
      "SELECT script_id FROM recordings WHERE id='r1'",
    );
    expect(rec).toEqual({ script_id: null });
  });

  it('duplicates with a new title', async () => {
    const { repo } = await setup();
    const s = await repo.create({ title: 'A', body: 'body text' });
    const copy = await repo.duplicate(s.id, 'A (copy)');
    expect(copy).toMatchObject({ title: 'A (copy)', body: 'body text' });
    expect(copy?.id).not.toBe(s.id);
    expect(await repo.duplicate('missing', 'x')).toBeNull();
  });

  it('list returns a short preview, not the full body', async () => {
    const { repo } = await setup();
    await repo.create({ title: 'Long', body: `First line\n${'word '.repeat(5000)}` });
    const [item] = await repo.list();
    expect(item?.firstLine).toBe('First line');
    expect(item?.wordCount).toBe(5002);
  });

  it('stays fast with 2,000 scripts', async () => {
    const { db, repo } = await setup();
    const body = 'Lorem ipsum dolor sit amet, ẹ̀kọ́ consectetur adipiscing elit. '.repeat(80);
    await db.transaction(async () => {
      for (let i = 0; i < 2000; i++) await repo.create({ title: `Script ${i}`, body });
    });
    const t0 = performance.now();
    const all = await repo.list();
    const found = await repo.list('script 1999');
    const t1 = performance.now();
    expect(all).toHaveLength(2000);
    expect(found).toHaveLength(1);
    // Generous bound for CI machines; on-device numbers go in the stage report.
    expect(t1 - t0).toBeLessThan(500);
  });

  it('exports all active scripts in creation order', async () => {
    const { repo, clock } = await setup();
    await repo.create({ title: 'first' });
    clock.advance(1);
    const second = await repo.create({ title: 'second' });
    clock.advance(1);
    await repo.create({ title: 'third' });
    await repo.softDelete(second.id);
    expect((await repo.all()).map((s) => s.title)).toEqual(['first', 'third']);
  });
});
