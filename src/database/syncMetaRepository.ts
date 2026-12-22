import type { SyncStatus } from '../types/domain';
import type { SqlDatabase, SqlStatement } from './types';

export interface SyncMeta {
  /** When the last complete synchronisation finished (ms since epoch). */
  lastSuccessAt: number | null;
  /** When any synchronisation was last attempted. */
  lastAttemptAt: number | null;
  lastStatus: SyncStatus;
  lastError: string | null;
  /** `meta.pagination.records` the API reported at the last sync. */
  remoteRecords: number | null;
}

const KEYS = {
  lastSuccessAt: 'last_success_at',
  lastAttemptAt: 'last_attempt_at',
  lastStatus: 'last_status',
  lastError: 'last_error',
  remoteRecords: 'remote_records',
} as const;

const STATUSES: SyncStatus[] = ['idle', 'syncing', 'success', 'partial', 'error'];

export async function loadSyncMeta(db: SqlDatabase): Promise<SyncMeta> {
  const rows = await db.query('SELECT key, value FROM sync_meta');
  const values = new Map(rows.map(row => [String(row.key), typeof row.value === 'string' ? row.value : null]));
  const numeric = (key: string): number | null => {
    const raw = values.get(key);
    const parsed = raw == null ? NaN : Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  };
  const status = values.get(KEYS.lastStatus);
  // "syncing" can only be left behind by a sync the process did not survive.
  const lastStatus = STATUSES.find(item => item === status && item !== 'syncing') ?? 'idle';
  return {
    lastSuccessAt: numeric(KEYS.lastSuccessAt),
    lastAttemptAt: numeric(KEYS.lastAttemptAt),
    lastStatus,
    lastError: values.get(KEYS.lastError) ?? null,
    remoteRecords: numeric(KEYS.remoteRecords),
  };
}

/** Statements that write the given fields; the others are left as they are. */
export function syncMetaStatements(meta: Partial<SyncMeta>): SqlStatement[] {
  const statements: SqlStatement[] = [];
  (Object.keys(KEYS) as (keyof SyncMeta)[]).forEach(field => {
    if (!(field in meta)) return;
    const value = meta[field];
    statements.push([
      'INSERT INTO sync_meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
      [KEYS[field], value === null || value === undefined ? null : String(value)],
    ]);
  });
  return statements;
}

export async function saveSyncMeta(db: SqlDatabase, meta: Partial<SyncMeta>): Promise<void> {
  await db.batch(syncMetaStatements(meta));
}
