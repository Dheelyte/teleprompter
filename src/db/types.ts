export type BindValue = string | number | null;

/**
 * The subset of SQLite we use. Implemented by expo-sqlite in the app and by
 * node:sqlite in unit tests, so repositories and migrations are tested for real.
 */
export interface Db {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: BindValue[]): Promise<{ changes: number }>;
  all<T>(sql: string, params?: BindValue[]): Promise<T[]>;
  first<T>(sql: string, params?: BindValue[]): Promise<T | null>;
  /** Runs `fn` atomically. Nested calls are not supported. */
  transaction(fn: (tx: Db) => Promise<void>): Promise<void>;
}
