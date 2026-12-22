export type SqlValue = string | number | null;
export type SqlRow = Record<string, unknown>;
export type SqlStatement = [sql: string, params?: SqlValue[]];

/**
 * The few database operations the app needs. The device uses op-sqlite
 * (src/database/opSqlite.ts); the tests run the same repositories against
 * better-sqlite3 (src/tests/helpers/memoryDb.ts).
 */
export interface SqlDatabase {
  query(sql: string, params?: SqlValue[]): Promise<SqlRow[]>;
  run(sql: string, params?: SqlValue[]): Promise<void>;
  /** All statements in one transaction: either every one is applied or none. */
  batch(statements: SqlStatement[]): Promise<void>;
}
