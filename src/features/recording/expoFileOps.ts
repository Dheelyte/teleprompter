import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { createVideoPlayer } from 'expo-video';

import { excludeFromBackup } from '../../../modules/exclude-from-backup';

import { sweepRecordings, type FileOps } from './files';

/** Where in-progress takes are written (cache), before being moved into documents. */
export const takesCacheDir = () => new Directory(Paths.cache, 'takes');
export const recordingsDirectory = () => new Directory(Paths.document, 'recordings');

/** Resolves true if the file opens and reports a duration. */
export function playable(uri: string, timeoutMs = 5000): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    const player = createVideoPlayer(uri);
    const done = (v: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      sub.remove();
      player.release();
      resolve(v);
    };
    const timer = setTimeout(() => done(false), timeoutMs);
    const sub = player.addListener('statusChange', ({ status }) => {
      if (status === 'readyToPlay') done(player.duration > 0);
      else if (status === 'error') done(false);
    });
  });
}

function videosIn(dir: Directory, depth = 0): string[] {
  if (depth > 2 || !dir.exists) return [];
  const out: string[] = [];
  for (const entry of dir.list()) {
    if (entry instanceof Directory) out.push(...videosIn(entry, depth + 1));
    else if (/\.(mp4|mov)$/i.test(entry.name)) out.push(entry.uri);
  }
  return out;
}

export const expoFileOps: FileOps = {
  recordingsDir: () => recordingsDirectory().uri,
  ensureDir: (uri) => {
    const d = new Directory(uri);
    if (!d.exists) {
      d.create({ intermediates: true });
      // iOS: keep large videos out of iCloud backups (Android: plugins/withBackupRules.js).
      excludeFromBackup(d.uri);
    }
  },
  move: (from, to) => {
    const f = new File(from);
    f.moveSync(new File(to));
    // The folder flag isn't inherited reliably by moved files, so mark each one too.
    excludeFromBackup(f.uri);
    return f.uri;
  },
  exists: (uri) => new File(uri).exists,
  size: (uri) => {
    const f = new File(uri);
    return f.exists ? f.size : 0;
  },
  delete: (uri) => {
    const f = new File(uri);
    if (f.exists) f.delete();
  },
  list: (dirUri) => {
    const d = new Directory(dirUri);
    return d.exists
      ? d
          .list()
          .filter((e): e is File => e instanceof File)
          .map((f) => f.uri)
      : [];
  },
  playable,
  // Our own takes folder, plus expo-camera's default cache folder.
  cacheVideos: () => [
    ...videosIn(takesCacheDir()),
    ...videosIn(new Directory(Paths.cache, 'Camera')),
  ],
};

/** Launch-time clean-up: adopt or remove leftovers from a crash mid-recording. Never throws. */
export async function sweepAtLaunch(repo: Parameters<typeof sweepRecordings>[1]): Promise<void> {
  try {
    await sweepRecordings(expoFileOps, repo, { now: Date.now, newId: () => Crypto.randomUUID() });
  } catch {
    // Logged by the caller's crash reporter if needed; never block launch.
  }
}
