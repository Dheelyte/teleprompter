/**
 * Spike B: crash safety. Before recording, write a marker naming the target
 * file. On the next launch, if the marker is still there, the app did not
 * finish the recording: report whether the partial file exists and plays.
 */
import { Directory, File, Paths } from 'expo-file-system';
import { createVideoPlayer } from 'expo-video';

import type { CameraLibraryId } from '@/features/recording';

export type CrashMarker = {
  lib: CameraLibraryId;
  /** Target path (vision-camera) or null when the library picks the path (expo-camera). */
  filePath: string | null;
  /** Cache files that existed before recording, to find a new one afterwards. */
  cacheBefore: string[];
  startedAt: number;
};

export type CrashCheckResult =
  | { kind: 'no_marker' }
  | {
      kind: 'found';
      lib: CameraLibraryId;
      uri: string | null;
      exists: boolean;
      size: number;
      plays: boolean | 'timeout';
    };

const markerFile = () => new File(Paths.document, 'lab-crash-marker.json');
export const labRecordingsDir = () => new Directory(Paths.document, 'lab');

function listCacheVideos(): string[] {
  const out: string[] = [];
  const walk = (dir: Directory, depth: number) => {
    if (depth > 3 || !dir.exists) return;
    for (const entry of dir.list()) {
      if (entry instanceof Directory) walk(entry, depth + 1);
      else if (/\.(mp4|mov)$/i.test(entry.name)) out.push(entry.uri);
    }
  };
  walk(Paths.cache, 0);
  return out;
}

export function writeCrashMarker(lib: CameraLibraryId, filePath: string | null): void {
  const marker: CrashMarker = {
    lib,
    filePath,
    cacheBefore: listCacheVideos(),
    startedAt: Date.now(),
  };
  const f = markerFile();
  if (!f.exists) f.create();
  f.writeSync(JSON.stringify(marker));
}

export function clearCrashMarker(): void {
  const f = markerFile();
  if (f.exists) f.delete();
}

export function playable(uri: string, timeoutMs = 5000): Promise<boolean | 'timeout'> {
  return new Promise((resolve) => {
    const player = createVideoPlayer(uri);
    const done = (v: boolean | 'timeout') => {
      clearTimeout(timer);
      sub.remove();
      player.release();
      resolve(v);
    };
    const timer = setTimeout(() => done('timeout'), timeoutMs);
    const sub = player.addListener('statusChange', ({ status }) => {
      if (status === 'readyToPlay') done(player.duration > 0);
      else if (status === 'error') done(false);
    });
  });
}

export async function checkCrashMarker(): Promise<CrashCheckResult> {
  const f = markerFile();
  if (!f.exists) return { kind: 'no_marker' };
  let marker: CrashMarker;
  try {
    marker = JSON.parse(await f.text()) as CrashMarker;
  } catch {
    f.delete();
    return { kind: 'no_marker' };
  }
  let uri: string | null = null;
  if (marker.filePath) {
    uri = marker.filePath.startsWith('file://') ? marker.filePath : `file://${marker.filePath}`;
  } else {
    const before = new Set(marker.cacheBefore);
    uri = listCacheVideos().find((u) => !before.has(u)) ?? null;
  }
  const file = uri ? new File(uri) : null;
  const exists = !!file?.exists;
  const size = exists && file ? file.size : 0;
  const plays = exists && uri && size > 0 ? await playable(uri) : false;
  f.delete();
  return { kind: 'found', lib: marker.lib, uri, exists, size, plays };
}
