/**
 * What the user can do with a take: save to gallery, remove the app's copy,
 * delete. Pure orchestration over small interfaces so it can be tested.
 */
import { logger } from '@/lib/logger';

import type { FileOps } from './files';
import type { RecordingsRepository } from './repository';

export interface Gallery {
  /** Asks for (write-only, video) photo access. Called only when the user taps Save. */
  requestPermission(): Promise<'granted' | 'denied'>;
  /** Saves the file into the album; returns the gallery asset id once saved. */
  save(fileUri: string, albumName: string): Promise<string>;
  /** True if the asset still exists in the gallery. */
  exists(assetId: string): Promise<boolean>;
}

export type SaveResult =
  | { kind: 'saved'; assetId: string }
  | { kind: 'already_saved'; assetId: string }
  | { kind: 'permission_denied' }
  | { kind: 'no_file' }
  | { kind: 'failed' };

export async function saveToGallery(
  gallery: Gallery,
  repo: RecordingsRepository,
  recordingId: string,
  albumName: string,
): Promise<SaveResult> {
  const rec = await repo.get(recordingId);
  if (!rec?.fileUri) return { kind: 'no_file' };
  if (rec.galleryAssetId && (await gallery.exists(rec.galleryAssetId).catch(() => false))) {
    return { kind: 'already_saved', assetId: rec.galleryAssetId };
  }
  if ((await gallery.requestPermission()) !== 'granted') return { kind: 'permission_denied' };
  try {
    const assetId = await gallery.save(rec.fileUri, albumName);
    await repo.setGalleryAsset(recordingId, assetId);
    logger.info('gallery_saved');
    return { kind: 'saved', assetId };
  } catch {
    logger.warn('gallery_save_failed');
    return { kind: 'failed' };
  }
}

/**
 * Removes the app's own copy. Only after a confirmed gallery save: the asset
 * must be recorded *and* still exist in the gallery.
 */
export async function removeAppCopy(
  gallery: Gallery,
  files: FileOps,
  repo: RecordingsRepository,
  recordingId: string,
): Promise<boolean> {
  const rec = await repo.get(recordingId);
  if (!rec?.fileUri || !rec.galleryAssetId) return false;
  if (!(await gallery.exists(rec.galleryAssetId).catch(() => false))) return false;
  // Row first: if deleting the file then fails, the sweep re-adopts it (nothing lost).
  if (!(await repo.clearFile(recordingId))) return false;
  try {
    files.delete(rec.fileUri);
  } catch {
    logger.warn('app_copy_delete_failed');
  }
  return true;
}

/** Deletes a take the user asked to delete: the app's file and its row. Gallery copies are untouched. */
export async function deleteTake(
  files: FileOps,
  repo: RecordingsRepository,
  recordingId: string,
): Promise<void> {
  const rec = await repo.get(recordingId);
  if (!rec) return;
  if (rec.fileUri) files.delete(rec.fileUri);
  await repo.delete(recordingId);
}

export async function deleteTakes(
  files: FileOps,
  repo: RecordingsRepository,
  ids: string[],
): Promise<number> {
  let n = 0;
  for (const id of ids) {
    try {
      await deleteTake(files, repo, id);
      n++;
    } catch {
      logger.warn('take_delete_failed');
    }
  }
  return n;
}

/** Bytes as "820 KB", "12.4 MB", "1.2 GB". */
export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(0, Math.round(bytes / 1024))} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
}
