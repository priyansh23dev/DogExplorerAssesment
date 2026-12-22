import Database from 'better-sqlite3';
import { migrate } from '../../database/schema';
import type { SqlDatabase, SqlRow, SqlStatement, SqlValue } from '../../database/types';

export interface TestDatabase extends SqlDatabase {
  /** Makes the next `batch` call fail, to prove a failed write changes nothing. */
  failNextBatch(): void;
  close(): void;
}

/** A real SQLite database in memory, behind the same interface the app uses on device. */
export async function createMemoryDb(): Promise<TestDatabase> {
  const raw = new Database(':memory:');
  let failNext = false;
  const db: TestDatabase = {
    async query(sql: string, params: SqlValue[] = []): Promise<SqlRow[]> {
      const statement = raw.prepare(sql);
      return (statement.reader ? statement.all(...params) : []) as SqlRow[];
    },
    async run(sql: string, params: SqlValue[] = []): Promise<void> {
      const statement = raw.prepare(sql);
      if (statement.reader) statement.all(...params);
      else statement.run(...params);
    },
    async batch(statements: SqlStatement[]): Promise<void> {
      const apply = raw.transaction(() => {
        statements.forEach(([sql, params], index) => {
          raw.prepare(sql).run(...(params ?? []));
          if (failNext && index === Math.floor(statements.length / 2)) {
            failNext = false;
            throw new Error('disk I/O error');
          }
        });
      });
      apply();
    },
    failNextBatch() {
      failNext = true;
    },
    close() {
      raw.close();
    },
  };
  await migrate(db);
  return db;
}
