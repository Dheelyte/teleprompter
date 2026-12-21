import { migrate } from '@/db';
import { createTestDb } from '@/db/testing/nodeDb';

import type { FileOps } from '../files';
import { createRecordingsRepository } from '../repository';
import {
  deleteTake,
  deleteTakes,
  formatBytes,
  removeAppCopy,
  saveToGallery,
  type Gallery,
} from '../takeActions';

jest.mock('expo-sqlite', () => ({}));

function fakeGallery(opts: { permission?: 'granted' | 'denied'; fail?: boolean } = {}) {
  const assets = new Set<string>();
  const calls = { permission: 0, save: 0 };
  const g: Gallery & { assets: Set<string>; calls: typeof calls } = {
    assets,
    calls,
    requestPermission: async () => {
      calls.permission++;
      return opts.permission ?? 'granted';
    },
    save: async (uri) => {
      calls.save++;
      if (opts.fail) throw new Error('nope');
      const id = `asset:${uri}`;
      assets.add(id);
      return id;
    },
    exists: async (id) => assets.has(id),
  };
  return g;
}

function fakeFiles(present: string[]) {
  const fs = new Set(present);
  const ops = {
    fs,
    delete: jest.fn((u: string) => {
      fs.delete(u);
    }),
  } as unknown as FileOps & { fs: Set<string>; delete: jest.Mock };
  return ops;
}

async function setup() {
  const db = createTestDb();
  await migrate(db);
  const repo = createRecordingsRepository(db);
  await repo.insert({
    id: 'r1',
    scriptId: null,
    fileUri: 'file:///rec/r1.mp4',
    galleryAssetId: null,
    durationMs: 1,
    sizeBytes: 100,
    camera: 'front',
    createdAt: 1,
  });
  return repo;
}

describe('saveToGallery', () => {
  it('asks for permission only on save, then records the asset id', async () => {
    const repo = await setup();
    const g = fakeGallery();
    expect(g.calls.permission).toBe(0);
    expect(await saveToGallery(g, repo, 'r1', 'Teleprompter')).toEqual({
      kind: 'saved',
      assetId: 'asset:file:///rec/r1.mp4',
    });
    expect(g.calls.permission).toBe(1);
    expect((await repo.get('r1'))?.galleryAssetId).toBe('asset:file:///rec/r1.mp4');
  });
  it('does not save twice', async () => {
    const repo = await setup();
    const g = fakeGallery();
    await saveToGallery(g, repo, 'r1', 'T');
    expect((await saveToGallery(g, repo, 'r1', 'T')).kind).toBe('already_saved');
    expect(g.calls.save).toBe(1);
  });
  it('saves again if the gallery copy was deleted', async () => {
    const repo = await setup();
    const g = fakeGallery();
    await saveToGallery(g, repo, 'r1', 'T');
    g.assets.clear();
    expect((await saveToGallery(g, repo, 'r1', 'T')).kind).toBe('saved');
  });
  it('reports a refusal and failures without changing the row', async () => {
    const repo = await setup();
    expect((await saveToGallery(fakeGallery({ permission: 'denied' }), repo, 'r1', 'T')).kind).toBe(
      'permission_denied',
    );
    expect((await saveToGallery(fakeGallery({ fail: true }), repo, 'r1', 'T')).kind).toBe('failed');
    expect((await repo.get('r1'))?.galleryAssetId).toBeNull();
    expect((await saveToGallery(fakeGallery(), repo, 'missing', 'T')).kind).toBe('no_file');
  });
});

describe('removeAppCopy', () => {
  it('never removes the copy before a confirmed gallery save', async () => {
    const repo = await setup();
    const files = fakeFiles(['file:///rec/r1.mp4']);
    const g = fakeGallery();
    expect(await removeAppCopy(g, files, repo, 'r1')).toBe(false);
    expect(files.fs.has('file:///rec/r1.mp4')).toBe(true);
  });
  it('does not remove the copy if the gallery asset has gone', async () => {
    const repo = await setup();
    const files = fakeFiles(['file:///rec/r1.mp4']);
    const g = fakeGallery();
    await saveToGallery(g, repo, 'r1', 'T');
    g.assets.clear();
    expect(await removeAppCopy(g, files, repo, 'r1')).toBe(false);
    expect(files.fs.has('file:///rec/r1.mp4')).toBe(true);
  });
  it('removes the copy after a confirmed save', async () => {
    const repo = await setup();
    const files = fakeFiles(['file:///rec/r1.mp4']);
    const g = fakeGallery();
    await saveToGallery(g, repo, 'r1', 'T');
    expect(await removeAppCopy(g, files, repo, 'r1')).toBe(true);
    expect(files.fs.has('file:///rec/r1.mp4')).toBe(false);
    expect(await repo.get('r1')).toMatchObject({
      fileUri: null,
      galleryAssetId: 'asset:file:///rec/r1.mp4',
    });
  });
});

describe('deleting takes', () => {
  it('deletes the file and the row', async () => {
    const repo = await setup();
    const files = fakeFiles(['file:///rec/r1.mp4']);
    await deleteTake(files, repo, 'r1');
    expect(files.fs.size).toBe(0);
    expect(await repo.get('r1')).toBeNull();
  });
  it('bulk deletes and counts, skipping failures', async () => {
    const repo = await setup();
    await repo.insert({
      id: 'r2',
      scriptId: null,
      fileUri: null,
      galleryAssetId: 'a',
      durationMs: 1,
      sizeBytes: 0,
      camera: 'back',
      createdAt: 2,
    });
    const files = fakeFiles(['file:///rec/r1.mp4']);
    expect(await deleteTakes(files, repo, ['r1', 'r2', 'nope'])).toBe(3);
    expect(await repo.list()).toEqual([]);
  });
});

it('formats sizes', () => {
  expect(formatBytes(2048)).toBe('2 KB');
  expect(formatBytes(12.4 * 1024 ** 2)).toBe('12.4 MB');
  expect(formatBytes(1.25 * 1024 ** 3)).toBe('1.3 GB');
});
