import type { Db } from '@/db';

export type Recording = {
  id: string;
  scriptId: string | null;
  /** NULL once the app's own copy is removed (after a confirmed gallery save). */
  fileUri: string | null;
  galleryAssetId: string | null;
  durationMs: number | null;
  sizeBytes: number | null;
  camera: 'front' | 'back' | null;
  createdAt: number;
};

export type RecordingWithScript = Recording & { scriptTitle: string | null };

type Row = {
  id: string;
  script_id: string | null;
  file_uri: string | null;
  gallery_asset_id: string | null;
  duration_ms: number | null;
  size_bytes: number | null;
  camera: string | null;
  created_at: number;
  script_title?: string | null;
};

const toRecording = (r: Row): RecordingWithScript => ({
  id: r.id,
  scriptId: r.script_id,
  fileUri: r.file_uri,
  galleryAssetId: r.gallery_asset_id,
  durationMs: r.duration_ms,
  sizeBytes: r.size_bytes,
  camera: r.camera === 'front' || r.camera === 'back' ? r.camera : null,
  createdAt: r.created_at,
  scriptTitle: r.script_title ?? null,
});

const SELECT = `SELECT r.*, s.title AS script_title FROM recordings r LEFT JOIN scripts s ON s.id = r.script_id`;

export function createRecordingsRepository(db: Db) {
  async function get(id: string): Promise<RecordingWithScript | null> {
    const row = await db.first<Row>(`${SELECT} WHERE r.id = ?`, [id]);
    return row ? toRecording(row) : null;
  }

  return {
    get,
    async insert(rec: Recording): Promise<void> {
      await db.run(
        `INSERT INTO recordings (id, script_id, file_uri, gallery_asset_id, duration_ms, size_bytes, camera, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          rec.id,
          rec.scriptId,
          rec.fileUri,
          rec.galleryAssetId,
          rec.durationMs,
          rec.sizeBytes,
          rec.camera,
          rec.createdAt,
        ],
      );
    },
    /** All takes, newest first, with their script title (null if the script is gone). */
    async list(): Promise<RecordingWithScript[]> {
      return (await db.all<Row>(`${SELECT} ORDER BY r.created_at DESC`)).map(toRecording);
    },
    async listForScript(scriptId: string): Promise<RecordingWithScript[]> {
      return (
        await db.all<Row>(`${SELECT} WHERE r.script_id = ? ORDER BY r.created_at DESC`, [scriptId])
      ).map(toRecording);
    },
    async knownFileUris(): Promise<Set<string>> {
      const rows = await db.all<{ file_uri: string }>(
        'SELECT file_uri FROM recordings WHERE file_uri IS NOT NULL',
      );
      return new Set(rows.map((r) => r.file_uri));
    },
    async setGalleryAsset(id: string, assetId: string): Promise<void> {
      await db.run('UPDATE recordings SET gallery_asset_id = ? WHERE id = ?', [assetId, id]);
    },
    /** Marks the app's copy as removed. Only allowed after a confirmed gallery save. */
    async clearFile(id: string): Promise<boolean> {
      const r = await db.run(
        'UPDATE recordings SET file_uri = NULL, size_bytes = 0 WHERE id = ? AND gallery_asset_id IS NOT NULL',
        [id],
      );
      return r.changes === 1;
    },
    async delete(id: string): Promise<void> {
      await db.run('DELETE FROM recordings WHERE id = ?', [id]);
    },
    /** Bytes used by the app's own copies. */
    /** Number of recordings per script (for the script cards). */
    async countsByScript(): Promise<Map<string, number>> {
      const rows = await db.all<{ script_id: string; n: number }>(
        'SELECT script_id, COUNT(*) AS n FROM recordings WHERE script_id IS NOT NULL GROUP BY script_id',
      );
      return new Map(rows.map((r) => [r.script_id, r.n]));
    },
    async totalBytes(): Promise<number> {
      const r = await db.first<{ n: number | null }>(
        'SELECT SUM(size_bytes) AS n FROM recordings WHERE file_uri IS NOT NULL',
      );
      return r?.n ?? 0;
    },
  };
}

export type RecordingsRepository = ReturnType<typeof createRecordingsRepository>;
