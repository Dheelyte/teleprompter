/**
 * File handling for takes. The rules (standing rule 6):
 * - A finished take is moved out of the cache into documents/recordings/<id>.mp4,
 *   then its row is added. If adding the row fails, the file stays and is
 *   adopted on the next launch.
 * - Nothing here deletes a playable take unless the user asked.
 * - Unplayable leftovers from a crash are removed and the event is logged.
 */
import { logger } from '@/lib/logger';

import type { Recording, RecordingsRepository } from './repository';

export interface FileOps {
  recordingsDir(): string;
  ensureDir(uri: string): void;
  /** Moves a file; returns the new URI. */
  move(fromUri: string, toUri: string): string;
  exists(uri: string): boolean;
  size(uri: string): number;
  delete(uri: string): void;
  list(dirUri: string): string[];
  playable(uri: string): Promise<boolean>;
  /** Files the camera libraries may have left in the cache. */
  cacheVideos(): string[];
}

export const RECORDING_EXT = 'mp4';

export function recordingUri(ops: FileOps, id: string): string {
  return `${ops.recordingsDir().replace(/\/$/, '')}/${id}.${RECORDING_EXT}`;
}

export function idFromUri(uri: string): string | null {
  const m = /\/([0-9a-f-]{36})\.mp4$/i.exec(uri);
  return m?.[1] ?? null;
}

export async function finalizeTake(
  ops: FileOps,
  repo: RecordingsRepository,
  take: {
    id: string;
    tempUri: string;
    scriptId: string | null;
    durationMs: number;
    camera: 'front' | 'back';
    createdAt: number;
  },
): Promise<Recording> {
  ops.ensureDir(ops.recordingsDir());
  const target = recordingUri(ops, take.id);
  const fileUri = take.tempUri === target ? target : ops.move(take.tempUri, target);
  const rec: Recording = {
    id: take.id,
    scriptId: take.scriptId,
    fileUri,
    galleryAssetId: null,
    durationMs: take.durationMs,
    sizeBytes: ops.exists(fileUri) ? ops.size(fileUri) : null,
    camera: take.camera,
    createdAt: take.createdAt,
  };
  await repo.insert(rec);
  logger.info('take_saved', { camera: take.camera });
  return rec;
}

export type SweepResult = { adopted: number; removedUnplayable: number; cacheRemoved: number };

/**
 * Runs at launch. Files in the recordings folder without a row are adopted if
 * they play, removed if they don't (crash leftovers). Video leftovers in the
 * cache from an unfinished recording are removed if unplayable, and adopted if
 * they play (so nothing playable is lost).
 */
export async function sweepRecordings(
  ops: FileOps,
  repo: RecordingsRepository,
  opts: { now: () => number; newId: () => string },
): Promise<SweepResult> {
  const result: SweepResult = { adopted: 0, removedUnplayable: 0, cacheRemoved: 0 };
  const dir = ops.recordingsDir();
  ops.ensureDir(dir);
  const known = await repo.knownFileUris();

  const adopt = async (uri: string, id: string) => {
    const target = recordingUri(ops, id);
    const fileUri = uri === target ? uri : ops.move(uri, target);
    await repo.insert({
      id,
      scriptId: null,
      fileUri,
      galleryAssetId: null,
      durationMs: null,
      sizeBytes: ops.size(fileUri),
      camera: null,
      createdAt: opts.now(),
    });
    result.adopted++;
  };

  for (const uri of ops.list(dir)) {
    if (known.has(uri) || !uri.toLowerCase().endsWith(`.${RECORDING_EXT}`)) continue;
    if (ops.size(uri) > 0 && (await ops.playable(uri))) {
      await adopt(uri, idFromUri(uri) ?? opts.newId());
    } else {
      ops.delete(uri);
      result.removedUnplayable++;
    }
  }
  for (const uri of ops.cacheVideos()) {
    if (ops.size(uri) > 0 && (await ops.playable(uri))) {
      await adopt(uri, opts.newId());
    } else {
      ops.delete(uri);
      result.cacheRemoved++;
    }
  }
  if (result.adopted || result.removedUnplayable || result.cacheRemoved) {
    logger.warn('recordings_swept', { ...result });
  }
  return result;
}
