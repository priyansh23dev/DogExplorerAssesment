import { fetchAllBreeds, fetchGroups } from '../api/dogApi';
import { loadGroups, loadSummaries } from '../database/breedRepository';
import { synchronize, type SyncApi } from '../database/sync';
import { loadSyncMeta } from '../database/syncMetaRepository';
import type { SqlDatabase } from '../database/types';
import { errorMessage } from '../utils/format';
import { cacheFailed, cacheRead } from './breedsSlice';
import type { AppDispatch, RootState } from './index';
import { metaRead, syncFailed, syncFinished, syncProgress, syncStarted } from './syncSlice';

/** What the thunks reach outside the store for; replaced in tests. */
export interface AppServices {
  getDatabase: () => Promise<SqlDatabase>;
  api: SyncApi;
}

export const defaultApi: SyncApi = { fetchAllBreeds, fetchGroups };

type Thunk<T> = (dispatch: AppDispatch, getState: () => RootState) => Promise<T>;

/** SQLite → Redux. The UI only ever shows what this has read from the database. */
export const readCache =
  (services: AppServices): Thunk<number> =>
  async dispatch => {
    try {
      const db = await services.getDatabase();
      const [items, groups, meta] = await Promise.all([loadSummaries(db), loadGroups(db), loadSyncMeta(db)]);
      dispatch(cacheRead({ items, groups }));
      dispatch(
        metaRead({
          status: meta.lastStatus,
          lastSyncedAt: meta.lastSuccessAt,
          message: meta.lastStatus === 'success' ? null : meta.lastError,
        }),
      );
      return items.length;
    } catch (error: unknown) {
      dispatch(cacheFailed(errorMessage(error)));
      return 0;
    }
  };

let running: Promise<boolean> | null = null;

/**
 * API → SQLite → Redux. Only one sync runs at a time; a second request joins
 * the one in progress. A failure changes the banner and nothing else: the
 * rows already on screen stay, because they were read from SQLite and SQLite
 * was not touched.
 */
export const syncNow =
  (services: AppServices): Thunk<boolean> =>
  (dispatch, getState) => {
    if (running) return running;
    running = (async () => {
      dispatch(syncStarted());
      try {
        const db = await services.getDatabase();
        const outcome = await synchronize(db, services.api, {
          onProgress: (done, total) => dispatch(syncProgress({ done, total })),
        });
        await readCache(services)(dispatch, getState);
        dispatch(
          syncFinished({ status: outcome.status, finishedAt: outcome.finishedAt, message: outcome.warning }),
        );
        return outcome.status === 'success';
      } catch (error: unknown) {
        dispatch(syncFailed(errorMessage(error)));
        return false;
      } finally {
        running = null;
      }
    })();
    return running;
  };

/**
 * App start: show the cache at once, then refresh in the background.
 * `connectivityKnown` lets the caller hold the network attempt (never the
 * cache read) until the first connectivity report is in.
 */
export const bootstrap =
  (services: AppServices, connectivityKnown: Promise<unknown> = Promise.resolve()): Thunk<void> =>
  async (dispatch, getState) => {
    await readCache(services)(dispatch, getState);
    await connectivityKnown.catch(() => undefined);
    // Offline is known for certain only when a report said so; otherwise try.
    if (getState().sync.online !== false) {
      syncNow(services)(dispatch, getState).catch(() => undefined);
    }
  };

/** Syncs when the last complete sync is older than `staleMs` (app returning to the foreground). */
export const syncIfStale =
  (services: AppServices, staleMs: number, now: number = Date.now()): Thunk<boolean> =>
  async (dispatch, getState) => {
    const { online, status, lastSyncedAt } = getState().sync;
    if (online === false || status === 'syncing') return false;
    if (lastSyncedAt !== null && now - lastSyncedAt < staleMs) return false;
    await syncNow(services)(dispatch, getState);
    return true;
  };
