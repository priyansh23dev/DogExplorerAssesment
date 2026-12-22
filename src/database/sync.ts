import type { AllBreedsResult, DogApiOptions } from '../api/dogApi';
import type { Breed, BreedGroup } from '../types/domain';
import { errorMessage } from '../utils/format';
import { breedStatements, groupStatements } from './breedRepository';
import { saveSyncMeta, syncMetaStatements } from './syncMetaRepository';
import type { SqlDatabase, SqlStatement } from './types';

export interface SyncApi {
  fetchAllBreeds(options?: DogApiOptions): Promise<AllBreedsResult>;
  fetchGroups(options?: DogApiOptions): Promise<BreedGroup[]>;
}

export interface SyncOutcome {
  status: 'success' | 'partial';
  savedBreeds: number;
  removedBreeds: number;
  failedPages: number[];
  totalPages: number;
  /** What was incomplete, for the banner; null on a full success. */
  warning: string | null;
  finishedAt: number;
}

const CHUNK = 400;

/**
 * One synchronisation: API → SQLite.
 *
 * Rules that protect the cache:
 *  - Everything is written in a single transaction. A failure while writing
 *    leaves the database exactly as it was.
 *  - Rows are only ever removed after a COMPLETE sync (every page and the
 *    groups arrived, and the count matches what the API announced). A partial
 *    sync adds and updates, and never deletes.
 *  - If the first page cannot be fetched, nothing is written at all and the
 *    error is thrown to the caller; only the attempt is recorded.
 */
export async function synchronize(
  db: SqlDatabase,
  api: SyncApi,
  options: { now?: () => number; onProgress?: (done: number, total: number) => void } = {},
): Promise<SyncOutcome> {
  const now = options.now ?? Date.now;
  const startedAt = now();

  let groups: BreedGroup[] | null = null;
  let result: AllBreedsResult;
  try {
    const [groupsSettled, breedsSettled] = await Promise.allSettled([
      api.fetchGroups(),
      api.fetchAllBreeds({ onProgress: options.onProgress }),
    ]);
    if (groupsSettled.status === 'fulfilled') groups = groupsSettled.value;
    if (breedsSettled.status === 'rejected') throw breedsSettled.reason;
    result = breedsSettled.value;
    if (result.breeds.length === 0) throw new Error('The API returned no breeds');
  } catch (error: unknown) {
    await saveSyncMeta(db, {
      lastAttemptAt: startedAt,
      lastStatus: 'error',
      lastError: errorMessage(error),
    }).catch(() => undefined);
    throw error;
  }

  const countMatches = result.expectedRecords === null || result.breeds.length >= result.expectedRecords;
  const complete = result.failedPages.length === 0 && groups !== null && countMatches;

  // Written for the banner: what is missing, and how much did arrive.
  const problems: string[] = [];
  const received = `${result.breeds.length} of ${result.expectedRecords ?? 'an unknown number of'} breeds were updated`;
  if (result.failedPages.length) {
    const many = result.failedPages.length > 1;
    problems.push(
      `Page${many ? 's' : ''} ${result.failedPages.join(', ')} of ${result.totalPages} could not be loaded, so ${received}.`,
    );
  } else if (!countMatches) {
    problems.push(`Only ${received}.`);
  }
  if (groups === null) problems.push('The breed groups could not be refreshed.');
  const warning = problems.length ? problems.join(' ') : null;

  const finishedAt = now();
  const statements: SqlStatement[] = [];
  if (groups) statements.push(...groupStatements(groups));
  result.breeds.forEach((breed: Breed) => statements.push(...breedStatements(breed, finishedAt)));

  let removedBreeds = 0;
  if (complete && groups) {
    // Only now is it known that anything not received no longer exists remotely.
    const keep = new Set(result.breeds.map(breed => breed.id));
    const existing = await db.query('SELECT id FROM breeds');
    const stale = existing.map(row => String(row.id)).filter(id => !keep.has(id));
    removedBreeds = stale.length;
    for (let index = 0; index < stale.length; index += CHUNK) {
      const ids = stale.slice(index, index + CHUNK);
      const marks = ids.map(() => '?').join(', ');
      // Explicit, so it does not depend on the connection having foreign keys switched on.
      statements.push([`DELETE FROM breed_images WHERE breed_id IN (${marks})`, ids]);
      statements.push([`DELETE FROM breeds WHERE id IN (${marks})`, ids]);
    }
    const keepGroups = groups.map(group => group.id);
    if (keepGroups.length) {
      statements.push([
        `DELETE FROM breed_groups WHERE id NOT IN (${keepGroups.map(() => '?').join(', ')})`,
        keepGroups,
      ]);
    }
  }
  statements.push(
    ...syncMetaStatements({
      lastAttemptAt: startedAt,
      lastStatus: complete ? 'success' : 'partial',
      lastError: warning,
      remoteRecords: result.expectedRecords,
      ...(complete ? { lastSuccessAt: finishedAt } : {}),
    }),
  );

  try {
    await db.batch(statements);
  } catch (error: unknown) {
    await saveSyncMeta(db, {
      lastAttemptAt: startedAt,
      lastStatus: 'error',
      lastError: errorMessage(error),
    }).catch(() => undefined);
    throw error;
  }

  return {
    status: complete ? 'success' : 'partial',
    savedBreeds: result.breeds.length,
    removedBreeds,
    failedPages: result.failedPages,
    totalPages: result.totalPages,
    warning,
    finishedAt,
  };
}
