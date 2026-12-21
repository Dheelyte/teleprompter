import { logger } from '@/lib/logger';

import type { Db } from './types';

/**
 * Append-only list. NEVER edit a migration that has shipped (rule 6):
 * add a new one with the next version number.
 */
export type Migration = { version: number; name: string; sql: string };

export const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    name: 'initial',
    sql: `
      CREATE TABLE scripts (
        id TEXT PRIMARY KEY NOT NULL,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        search_text TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        last_opened_at INTEGER,
        word_count INTEGER NOT NULL,
        deleted_at INTEGER
      );
      CREATE INDEX idx_scripts_recent ON scripts (deleted_at, last_opened_at DESC, created_at DESC);
      CREATE TABLE recordings (
        id TEXT PRIMARY KEY NOT NULL,
        script_id TEXT REFERENCES scripts(id) ON DELETE SET NULL,
        file_uri TEXT,
        gallery_asset_id TEXT,
        duration_ms INTEGER,
        size_bytes INTEGER,
        camera TEXT,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX idx_recordings_script ON recordings (script_id, created_at DESC);
      CREATE TABLE settings (
        key TEXT PRIMARY KEY NOT NULL,
        json TEXT NOT NULL
      );
    `,
  },
];

export const LATEST_SCHEMA_VERSION = MIGRATIONS[MIGRATIONS.length - 1]?.version ?? 0;

export async function currentSchemaVersion(db: Db): Promise<number> {
  await db.exec(
    'CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY NOT NULL, applied_at INTEGER NOT NULL);',
  );
  const row = await db.first<{ v: number | null }>(
    'SELECT MAX(version) AS v FROM schema_migrations',
  );
  return row?.v ?? 0;
}

/** Applies pending migrations, each in its own transaction. Returns the versions applied. */
export async function migrate(
  db: Db,
  migrations: readonly Migration[] = MIGRATIONS,
  now: () => number = Date.now,
): Promise<number[]> {
  const from = await currentSchemaVersion(db);
  const pending = migrations.filter((m) => m.version > from).sort((a, b) => a.version - b.version);
  const applied: number[] = [];
  for (const m of pending) {
    await db.transaction(async (tx) => {
      await tx.exec(m.sql);
      await tx.run('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)', [
        m.version,
        now(),
      ]);
    });
    logger.info('db_migrated', { version: m.version });
    applied.push(m.version);
  }
  return applied;
}
