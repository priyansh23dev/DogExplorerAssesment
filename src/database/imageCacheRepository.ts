import type { SqlDatabase, SqlStatement } from './types';

export interface CachedImageRow {
  url: string;
  fileName: string;
  bytes: number;
  lastAccess: number;
}

export async function loadImageCache(db: SqlDatabase): Promise<CachedImageRow[]> {
  const rows = await db.query('SELECT url, file_name, bytes, last_access FROM image_cache');
  return rows.map(row => ({
    url: String(row.url),
    fileName: String(row.file_name),
    bytes: Number(row.bytes) || 0,
    lastAccess: Number(row.last_access) || 0,
  }));
}

/** Adds, removes and re-dates cache entries in one transaction. */
export async function writeImageCache(
  db: SqlDatabase,
  changes: { upsert?: CachedImageRow[]; remove?: string[] },
): Promise<void> {
  const statements: SqlStatement[] = [];
  (changes.remove ?? []).forEach(url => statements.push(['DELETE FROM image_cache WHERE url = ?', [url]]));
  (changes.upsert ?? []).forEach(row =>
    statements.push([
      `INSERT INTO image_cache (url, file_name, bytes, last_access) VALUES (?, ?, ?, ?)
       ON CONFLICT (url) DO UPDATE SET file_name = excluded.file_name, bytes = excluded.bytes, last_access = excluded.last_access`,
      [row.url, row.fileName, row.bytes, row.lastAccess],
    ]),
  );
  await db.batch(statements);
}
