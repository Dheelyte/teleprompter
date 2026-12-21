/* Test-only Db backed by Node's built-in SQLite. Not bundled into the app. */
import type { BindValue, Db } from '../types';

type Stmt = {
  run(...p: BindValue[]): { changes: number | bigint };
  all(...p: BindValue[]): unknown[];
  get(...p: BindValue[]): unknown;
};
type NodeDatabase = { exec(sql: string): void; prepare(sql: string): Stmt; close(): void };

export function createTestDb(path = ':memory:'): Db & { close(): void } {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { DatabaseSync } = require('node:sqlite') as {
    DatabaseSync: new (p: string) => NodeDatabase;
  };
  const raw = new DatabaseSync(path);
  raw.exec('PRAGMA foreign_keys = ON;');
  let inTx = false;
  const db: Db & { close(): void } = {
    exec: async (sql) => raw.exec(sql),
    run: async (sql, params = []) => ({ changes: Number(raw.prepare(sql).run(...params).changes) }),
    all: async <T>(sql: string, params: BindValue[] = []) => raw.prepare(sql).all(...params) as T[],
    first: async <T>(sql: string, params: BindValue[] = []) =>
      (raw.prepare(sql).get(...params) as T | undefined) ?? null,
    transaction: async (fn) => {
      if (inTx) throw new Error('nested transaction');
      inTx = true;
      raw.exec('BEGIN IMMEDIATE');
      try {
        await fn(db);
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      } finally {
        inTx = false;
      }
    },
    close: () => raw.close(),
  };
  return db;
}
