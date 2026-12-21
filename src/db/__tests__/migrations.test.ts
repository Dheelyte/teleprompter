import {
  currentSchemaVersion,
  LATEST_SCHEMA_VERSION,
  migrate,
  MIGRATIONS,
  type Migration,
} from '../migrations';
import { createTestDb } from '../testing/nodeDb';

/** Released schema versions. Add each new released version here (rule 6). */
const RELEASED_VERSIONS = [0, 1];

async function dbAtVersion(version: number) {
  const db = createTestDb();
  await migrate(
    db,
    MIGRATIONS.filter((m) => m.version <= version),
  );
  return db;
}

async function tableNames(db: Awaited<ReturnType<typeof dbAtVersion>>) {
  const rows = await db.all<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
  );
  return rows.map((r) => r.name);
}

describe('migrations', () => {
  it('versions are unique and ascending', () => {
    const versions = MIGRATIONS.map((m) => m.version);
    expect(versions).toEqual([...versions].sort((a, b) => a - b));
    expect(new Set(versions).size).toBe(versions.length);
  });

  it('migrates an empty database to the latest schema', async () => {
    const db = createTestDb();
    expect(await currentSchemaVersion(db)).toBe(0);
    expect(await migrate(db)).toEqual(MIGRATIONS.map((m) => m.version));
    expect(await currentSchemaVersion(db)).toBe(LATEST_SCHEMA_VERSION);
    expect(await tableNames(db)).toEqual([
      'recordings',
      'schema_migrations',
      'scripts',
      'settings',
    ]);
  });

  it('is idempotent', async () => {
    const db = createTestDb();
    await migrate(db);
    expect(await migrate(db)).toEqual([]);
  });

  it.each(RELEASED_VERSIONS)('upgrades from released version %i keeping data', async (from) => {
    const db = await dbAtVersion(from);
    if (from >= 1) {
      await db.run(
        "INSERT INTO scripts (id, title, body, search_text, created_at, updated_at, word_count) VALUES ('s1','T','B','t b',1,1,1)",
      );
    }
    await migrate(db);
    expect(await currentSchemaVersion(db)).toBe(LATEST_SCHEMA_VERSION);
    if (from >= 1) {
      expect(await db.first('SELECT id, title FROM scripts')).toEqual({ id: 's1', title: 'T' });
    }
  });

  it('rolls back a failing migration and leaves the version unchanged', async () => {
    const db = createTestDb();
    await migrate(db);
    const bad: Migration = {
      version: LATEST_SCHEMA_VERSION + 1,
      name: 'bad',
      sql: 'CREATE TABLE half_done (x INTEGER); SELECT * FROM no_such_table;',
    };
    await expect(migrate(db, [...MIGRATIONS, bad])).rejects.toThrow();
    expect(await currentSchemaVersion(db)).toBe(LATEST_SCHEMA_VERSION);
    expect(await tableNames(db)).not.toContain('half_done');
  });

  it('enforces foreign keys', async () => {
    const db = createTestDb();
    await migrate(db);
    const fk = await db.first<{ foreign_keys: number }>('PRAGMA foreign_keys');
    expect(fk?.foreign_keys).toBe(1);
    await expect(
      db.run("INSERT INTO recordings (id, script_id, created_at) VALUES ('r', 'missing', 1)"),
    ).rejects.toThrow();
  });
});
