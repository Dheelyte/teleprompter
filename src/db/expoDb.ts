import * as SQLite from 'expo-sqlite';

import { migrate } from './migrations';
import type { BindValue, Db } from './types';

export const DATABASE_NAME = 'teleprompter.db';

type ExpoLike = Pick<
  SQLite.SQLiteDatabase,
  'execAsync' | 'runAsync' | 'getAllAsync' | 'getFirstAsync'
>;

function wrap(native: ExpoLike, root: SQLite.SQLiteDatabase): Db {
  const db: Db = {
    exec: (sql) => native.execAsync(sql),
    run: async (sql, params: BindValue[] = []) => {
      const r = await native.runAsync(sql, params);
      return { changes: r.changes };
    },
    all: <T>(sql: string, params: BindValue[] = []) => native.getAllAsync<T>(sql, params),
    first: <T>(sql: string, params: BindValue[] = []) => native.getFirstAsync<T>(sql, params),
    // Exclusive transactions keep other async queries from interleaving.
    transaction: (fn) => root.withExclusiveTransactionAsync((txn) => fn(wrap(txn, root))),
  };
  return db;
}

let opened: Promise<Db> | null = null;

/** Opens the app database once, turns on foreign keys and WAL, and migrates it. */
export function openAppDb(): Promise<Db> {
  if (!opened) {
    opened = (async () => {
      const native = await SQLite.openDatabaseAsync(DATABASE_NAME);
      await native.execAsync('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
      const db = wrap(native, native);
      await migrate(db);
      return db;
    })();
    opened.catch(() => {
      opened = null;
    });
  }
  return opened;
}
