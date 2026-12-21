import * as Crypto from 'expo-crypto';

import type { Db } from '@/db';

import { buildSearchText, countWords, firstLine, likePattern } from '@/lib/text';

export const PURGE_AFTER_MS = 30 * 24 * 60 * 60 * 1000;
const PREVIEW_CHARS = 300;

export type Script = {
  id: string;
  title: string;
  body: string;
  createdAt: number;
  updatedAt: number;
  lastOpenedAt: number | null;
  wordCount: number;
  deletedAt: number | null;
};

export type ScriptSummary = {
  id: string;
  title: string;
  firstLine: string;
  wordCount: number;
  updatedAt: number;
  lastOpenedAt: number | null;
  deletedAt: number | null;
};

type Row = {
  id: string;
  title: string;
  body: string;
  created_at: number;
  updated_at: number;
  last_opened_at: number | null;
  word_count: number;
  deleted_at: number | null;
};

type SummaryRow = Omit<Row, 'body' | 'created_at'> & { preview: string };

const toScript = (r: Row): Script => ({
  id: r.id,
  title: r.title,
  body: r.body,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  lastOpenedAt: r.last_opened_at,
  wordCount: r.word_count,
  deletedAt: r.deleted_at,
});

const toSummary = (r: SummaryRow): ScriptSummary => ({
  id: r.id,
  title: r.title,
  firstLine: firstLine(r.preview),
  wordCount: r.word_count,
  updatedAt: r.updated_at,
  lastOpenedAt: r.last_opened_at,
  deletedAt: r.deleted_at,
});

const SUMMARY_COLUMNS = `id, title, substr(body, 1, ${PREVIEW_CHARS}) AS preview, word_count, updated_at, last_opened_at, deleted_at`;

export type ScriptsRepoOptions = { now?: () => number; uuid?: () => string };

export function createScriptsRepository(db: Db, opts: ScriptsRepoOptions = {}) {
  const now = opts.now ?? Date.now;
  const uuid = opts.uuid ?? (() => Crypto.randomUUID());

  async function get(id: string): Promise<Script | null> {
    const row = await db.first<Row>('SELECT * FROM scripts WHERE id = ?', [id]);
    return row ? toScript(row) : null;
  }

  async function create(input: { title: string; body?: string }): Promise<Script> {
    const t = now();
    const body = input.body ?? '';
    const id = uuid();
    await db.run(
      `INSERT INTO scripts (id, title, body, search_text, created_at, updated_at, last_opened_at, word_count, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
      [id, input.title, body, buildSearchText(input.title, body), t, t, t, countWords(body)],
    );
    const created = await get(id);
    if (!created) throw new Error('script insert failed');
    return created;
  }

  /** Saves title and/or body in one statement. Returns false if the script no longer exists. */
  async function update(id: string, patch: { title?: string; body?: string }): Promise<boolean> {
    const current = await get(id);
    if (!current) return false;
    const title = patch.title ?? current.title;
    const body = patch.body ?? current.body;
    if (title === current.title && body === current.body) return true;
    const r = await db.run(
      'UPDATE scripts SET title = ?, body = ?, search_text = ?, word_count = ?, updated_at = ? WHERE id = ?',
      [title, body, buildSearchText(title, body), countWords(body), now(), id],
    );
    return r.changes === 1;
  }

  async function markOpened(id: string): Promise<void> {
    await db.run('UPDATE scripts SET last_opened_at = ? WHERE id = ?', [now(), id]);
  }

  /** Active scripts, most recently opened first. */
  async function list(query = ''): Promise<ScriptSummary[]> {
    const q = query.trim();
    const rows = q
      ? await db.all<SummaryRow>(
          `SELECT ${SUMMARY_COLUMNS} FROM scripts
           WHERE deleted_at IS NULL AND search_text LIKE ? ESCAPE '\\'
           ORDER BY COALESCE(last_opened_at, created_at) DESC, created_at DESC`,
          [likePattern(q)],
        )
      : await db.all<SummaryRow>(
          `SELECT ${SUMMARY_COLUMNS} FROM scripts
           WHERE deleted_at IS NULL
           ORDER BY COALESCE(last_opened_at, created_at) DESC, created_at DESC`,
        );
    return rows.map(toSummary);
  }

  async function listDeleted(): Promise<ScriptSummary[]> {
    const rows = await db.all<SummaryRow>(
      `SELECT ${SUMMARY_COLUMNS} FROM scripts WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC`,
    );
    return rows.map(toSummary);
  }

  async function count(): Promise<number> {
    const r = await db.first<{ n: number }>(
      'SELECT COUNT(*) AS n FROM scripts WHERE deleted_at IS NULL',
    );
    return r?.n ?? 0;
  }

  async function duplicate(id: string, title: string): Promise<Script | null> {
    const src = await get(id);
    if (!src) return null;
    return create({ title, body: src.body });
  }

  async function softDelete(id: string): Promise<void> {
    await db.run('UPDATE scripts SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL', [
      now(),
      id,
    ]);
  }

  async function restore(id: string): Promise<void> {
    await db.run('UPDATE scripts SET deleted_at = NULL, updated_at = ? WHERE id = ?', [now(), id]);
  }

  /** Permanently deletes a script already in Recently deleted. Recordings keep a NULL script_id. */
  async function deletePermanently(id: string): Promise<void> {
    await db.run('DELETE FROM scripts WHERE id = ? AND deleted_at IS NOT NULL', [id]);
  }

  /**
   * Deletes a script left with no title and no text (a new script the user
   * abandoned), so it doesn't go to Recently deleted. One atomic statement;
   * never touches a script that has any text or recordings.
   */
  async function discardIfEmpty(id: string): Promise<boolean> {
    const r = await db.run(
      // trim() strips only spaces by default; also strip tabs and newlines.
      `DELETE FROM scripts WHERE id = ? AND deleted_at IS NULL
         AND trim(title, char(32, 9, 10, 13)) = '' AND trim(body, char(32, 9, 10, 13)) = ''
         AND NOT EXISTS (SELECT 1 FROM recordings WHERE script_id = scripts.id)`,
      [id],
    );
    return r.changes > 0;
  }

  async function purgeExpired(): Promise<number> {
    const r = await db.run('DELETE FROM scripts WHERE deleted_at IS NOT NULL AND deleted_at < ?', [
      now() - PURGE_AFTER_MS,
    ]);
    return r.changes;
  }

  async function all(): Promise<Script[]> {
    const rows = await db.all<Row>(
      'SELECT * FROM scripts WHERE deleted_at IS NULL ORDER BY created_at ASC',
    );
    return rows.map(toScript);
  }

  return {
    get,
    discardIfEmpty,
    create,
    update,
    markOpened,
    list,
    listDeleted,
    count,
    duplicate,
    softDelete,
    restore,
    deletePermanently,
    purgeExpired,
    all,
  };
}

export type ScriptsRepository = ReturnType<typeof createScriptsRepository>;
