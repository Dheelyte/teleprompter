import { migrate } from '@/db';
import { createTestDb } from '@/db/testing/nodeDb';

import { finalizeTake, idFromUri, sweepRecordings, type FileOps } from '../files';
import { createRecordingsRepository } from '../repository';

jest.mock('expo-sqlite', () => ({}));

const DIR = 'file:///docs/recordings';
const UUID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function memoryFs(
  files: Record<string, { size: number; playable: boolean }>,
  cache: string[] = [],
) {
  const fs = new Map(Object.entries(files));
  const ops: FileOps & { fs: typeof fs } = {
    fs,
    recordingsDir: () => DIR,
    ensureDir: () => undefined,
    move: (from, to) => {
      const f = fs.get(from);
      if (!f) throw new Error(`missing ${from}`);
      fs.delete(from);
      fs.set(to, f);
      return to;
    },
    exists: (u) => fs.has(u),
    size: (u) => fs.get(u)?.size ?? 0,
    delete: (u) => {
      fs.delete(u);
    },
    list: (d) => [...fs.keys()].filter((k) => k.startsWith(`${d}/`)),
    playable: async (u) => fs.get(u)?.playable ?? false,
    cacheVideos: () => cache.filter((c) => fs.has(c)),
  };
  return ops;
}

async function setup() {
  const db = createTestDb();
  await migrate(db);
  await db.run(
    "INSERT INTO scripts (id, title, body, search_text, created_at, updated_at, word_count) VALUES ('s1','My script','b','b',1,1,1)",
  );
  return { db, repo: createRecordingsRepository(db) };
}

describe('finalizeTake', () => {
  it('moves the take into documents/recordings/<id>.mp4 and adds its row', async () => {
    const { repo } = await setup();
    const ops = memoryFs({ 'file:///cache/tmp.mp4': { size: 1234, playable: true } });
    const rec = await finalizeTake(ops, repo, {
      id: UUID(1),
      tempUri: 'file:///cache/tmp.mp4',
      scriptId: 's1',
      durationMs: 5000,
      camera: 'front',
      createdAt: 10,
    });
    expect(rec.fileUri).toBe(`${DIR}/${UUID(1)}.mp4`);
    expect(ops.fs.has('file:///cache/tmp.mp4')).toBe(false);
    expect(await repo.get(UUID(1))).toMatchObject({
      sizeBytes: 1234,
      scriptTitle: 'My script',
      camera: 'front',
    });
  });

  it('keeps the moved file if the row cannot be added (adopted on next launch)', async () => {
    const { repo } = await setup();
    const ops = memoryFs({ 'file:///cache/tmp.mp4': { size: 10, playable: true } });
    const failing = { ...repo, insert: async () => Promise.reject(new Error('db')) };
    await expect(
      finalizeTake(ops, failing, {
        id: UUID(2),
        tempUri: 'file:///cache/tmp.mp4',
        scriptId: null,
        durationMs: 1,
        camera: 'back',
        createdAt: 1,
      }),
    ).rejects.toThrow('db');
    expect(ops.fs.has(`${DIR}/${UUID(2)}.mp4`)).toBe(true);
    const res = await sweepRecordings(ops, repo, { now: () => 99, newId: () => UUID(9) });
    expect(res.adopted).toBe(1);
    expect(await repo.get(UUID(2))).toMatchObject({
      fileUri: `${DIR}/${UUID(2)}.mp4`,
      scriptId: null,
    });
  });
});

describe('sweepRecordings', () => {
  it('removes unplayable leftovers and logs, keeps known files', async () => {
    const { repo } = await setup();
    const known = `${DIR}/${UUID(1)}.mp4`;
    await repo.insert({
      id: UUID(1),
      scriptId: null,
      fileUri: known,
      galleryAssetId: null,
      durationMs: 1,
      sizeBytes: 5,
      camera: 'front',
      createdAt: 1,
    });
    const ops = memoryFs({
      [known]: { size: 5, playable: true },
      [`${DIR}/${UUID(3)}.mp4`]: { size: 900, playable: false },
      [`${DIR}/${UUID(4)}.mp4`]: { size: 0, playable: false },
      [`${DIR}/notes.txt`]: { size: 1, playable: false },
    });
    const res = await sweepRecordings(ops, repo, { now: () => 1, newId: () => UUID(9) });
    expect(res).toEqual({ adopted: 0, removedUnplayable: 2, cacheRemoved: 0 });
    expect(ops.fs.has(known)).toBe(true);
    expect(ops.fs.has(`${DIR}/notes.txt`)).toBe(true);
  });

  it('adopts playable cache leftovers and removes unplayable ones', async () => {
    const { repo } = await setup();
    const ops = memoryFs(
      {
        'file:///cache/Camera/a.mp4': { size: 100, playable: true },
        'file:///cache/Camera/b.mp4': { size: 100, playable: false },
      },
      ['file:///cache/Camera/a.mp4', 'file:///cache/Camera/b.mp4'],
    );
    const res = await sweepRecordings(ops, repo, { now: () => 1, newId: () => UUID(7) });
    expect(res).toEqual({ adopted: 1, removedUnplayable: 0, cacheRemoved: 1 });
    expect(ops.fs.has(`${DIR}/${UUID(7)}.mp4`)).toBe(true);
    expect((await repo.list()).map((r) => r.id)).toEqual([UUID(7)]);
  });

  it('parses ids from file names', () => {
    expect(idFromUri(`${DIR}/${UUID(5)}.mp4`)).toBe(UUID(5));
    expect(idFromUri('file:///x/abc.mp4')).toBeNull();
  });
});

describe('recordings repository', () => {
  it('lists takes with script title, or null after the script is deleted', async () => {
    const { db, repo } = await setup();
    await repo.insert({
      id: 'r1',
      scriptId: 's1',
      fileUri: 'f1',
      galleryAssetId: null,
      durationMs: 1,
      sizeBytes: 100,
      camera: 'front',
      createdAt: 1,
    });
    await repo.insert({
      id: 'r2',
      scriptId: 's1',
      fileUri: 'f2',
      galleryAssetId: null,
      durationMs: 1,
      sizeBytes: 50,
      camera: 'back',
      createdAt: 2,
    });
    expect((await repo.listForScript('s1')).map((r) => r.id)).toEqual(['r2', 'r1']);
    expect(await repo.totalBytes()).toBe(150);
    await db.run("DELETE FROM scripts WHERE id = 's1'");
    expect((await repo.list()).map((r) => r.scriptTitle)).toEqual([null, null]);
  });

  it('only clears the app copy after a confirmed gallery save', async () => {
    const { repo } = await setup();
    await repo.insert({
      id: 'r1',
      scriptId: null,
      fileUri: 'f1',
      galleryAssetId: null,
      durationMs: 1,
      sizeBytes: 100,
      camera: 'front',
      createdAt: 1,
    });
    expect(await repo.clearFile('r1')).toBe(false);
    expect((await repo.get('r1'))?.fileUri).toBe('f1');
    await repo.setGalleryAsset('r1', 'asset-1');
    expect(await repo.clearFile('r1')).toBe(true);
    expect(await repo.get('r1')).toMatchObject({
      fileUri: null,
      galleryAssetId: 'asset-1',
      sizeBytes: 0,
    });
    expect(await repo.totalBytes()).toBe(0);
  });
});
