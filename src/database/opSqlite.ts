import { open, type DB } from '@op-engineering/op-sqlite';
import { migrate } from './schema';
import type { SqlDatabase, SqlRow, SqlStatement, SqlValue } from './types';

const wrap = (db: DB): SqlDatabase => ({
  async query(sql: string, params: SqlValue[] = []): Promise<SqlRow[]> {
    const result = await db.execute(sql, params);
    return result.rows;
  },
  async run(sql: string, params: SqlValue[] = []): Promise<void> {
    await db.execute(sql, params);
  },
  async batch(statements: SqlStatement[]): Promise<void> {
    if (!statements.length) return;
    // executeBatch runs the whole list in one transaction and rolls back on any failure.
    await db.executeBatch(statements.map(([sql, params]) => [sql, params ?? []]));
  },
});

let opened: Promise<SqlDatabase> | null = null;

/** The app's database, opened and migrated once. */
export function getDatabase(): Promise<SqlDatabase> {
  if (!opened) {
    opened = (async () => {
      const db = wrap(open({ name: 'dog-explorer.sqlite' }));
      await migrate(db);
      return db;
    })();
    // A failed open may be retried on the next call.
    opened.catch(() => {
      opened = null;
    });
  }
  return opened;
}
