import { ApiError } from '../api/client';
import type { SyncApi } from '../database/sync';
import { createAppStore } from '../store';
import { queryChanged, sizeToggled } from '../store/filtersSlice';
import { selectSections, selectVisibleBreeds } from '../store/selectors';
import { connectivityChanged } from '../store/syncSlice';
import { bootstrap, readCache, syncIfStale, syncNow, type AppServices } from '../store/thunks';
import { allBreeds, breed, GROUPS } from './helpers/factories';
import { createMemoryDb, type TestDatabase } from './helpers/memoryDb';

const many = (count: number) => Array.from({ length: count }, (_, index) => breed(index + 1));
const working: SyncApi = { fetchGroups: async () => GROUPS, fetchAllBreeds: async () => allBreeds(many(6)) };
const down: SyncApi = {
  fetchGroups: async () => { throw new ApiError('Network request failed', null, true); },
  fetchAllBreeds: async () => { throw new ApiError('Network request failed', null, true); },
};
const flush = () => new Promise<void>(resolve => setImmediate(resolve));

let db: TestDatabase;
const servicesWith = (api: SyncApi): AppServices => ({ getDatabase: async () => db, api });

beforeEach(async () => {
  db = await createMemoryDb();
});
afterEach(() => db.close());

/** A first launch that synced fine, then a fresh process (new store) on the same database. */
async function relaunch() {
  await createAppStore().dispatch(syncNow(servicesWith(working)));
  return createAppStore();
}

describe('offline behaviour', () => {
  it('shows cached breeds at start-up before any network answer', async () => {
    const store = await relaunch();
    // The network answers only when the test lets it.
    let release: () => void = () => undefined;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const hanging: SyncApi = {
      fetchGroups: () => gate.then(() => GROUPS),
      fetchAllBreeds: () => gate.then(() => allBreeds(many(6))),
    };
    await store.dispatch(bootstrap(servicesWith(hanging)));
    const state = store.getState();
    expect(state.breeds.cacheLoaded).toBe(true);
    expect(state.breeds.items).toHaveLength(6);
    expect(state.sync.status).toBe('syncing');
    expect(state.sync.lastSyncedAt).not.toBeNull();
    release();
    expect(await store.dispatch(syncNow(servicesWith(hanging)))).toBe(true);
  });

  it('keeps cached breeds on screen when the API fails', async () => {
    const store = await relaunch();
    await store.dispatch(readCache(servicesWith(down)));
    const lastSyncedAt = store.getState().sync.lastSyncedAt;
    const ok = await store.dispatch(syncNow(servicesWith(down)));
    expect(ok).toBe(false);
    const state = store.getState();
    expect(state.breeds.items).toHaveLength(6);
    expect(state.breeds.groups).toHaveLength(2);
    expect(state.sync).toMatchObject({ status: 'error', message: 'Network request failed', lastSyncedAt });
  });

  it('still shows the cache, with the stored error, on the launch after a failure', async () => {
    const first = await relaunch();
    await first.dispatch(syncNow(servicesWith(down)));
    const second = createAppStore();
    await second.dispatch(readCache(servicesWith(down)));
    expect(second.getState().breeds.items).toHaveLength(6);
    expect(second.getState().sync).toMatchObject({ status: 'error', message: 'Network request failed' });
  });

  it('does not start a sync when the device is known to be offline', async () => {
    const store = await relaunch();
    const fetchAllBreeds = jest.fn(working.fetchAllBreeds);
    store.dispatch(connectivityChanged(false));
    await store.dispatch(bootstrap(servicesWith({ ...working, fetchAllBreeds })));
    await flush();
    expect(fetchAllBreeds).not.toHaveBeenCalled();
    expect(store.getState().breeds.items).toHaveLength(6);
  });

  it('search and filters work on cached data', async () => {
    const store = await relaunch();
    await store.dispatch(readCache(servicesWith(down)));
    store.dispatch(queryChanged('alias 4'));
    expect(selectVisibleBreeds(store.getState()).map(item => item.id)).toEqual(['breed-4']);
    store.dispatch(sizeToggled('small'));
    expect(selectVisibleBreeds(store.getState())).toEqual([]);
    store.dispatch(sizeToggled('small'));
    store.dispatch(queryChanged(''));
    expect(selectSections(store.getState()).map(section => section.title)).toEqual(['Herding']);
  });

  it('recovers on the next sync once the API is back', async () => {
    const store = createAppStore();
    await store.dispatch(bootstrap(servicesWith(down)));
    await flush();
    await flush();
    expect(store.getState().breeds.items).toHaveLength(0);
    expect(store.getState().sync.status).toBe('error');
    expect(await store.dispatch(syncNow(servicesWith(working)))).toBe(true);
    expect(store.getState().breeds.items).toHaveLength(6);
    expect(store.getState().sync).toMatchObject({ status: 'success', message: null });
  });

  it('runs one sync at a time', async () => {
    const store = createAppStore();
    const fetchAllBreeds = jest.fn(working.fetchAllBreeds);
    const services = servicesWith({ ...working, fetchAllBreeds });
    await Promise.all([store.dispatch(syncNow(services)), store.dispatch(syncNow(services))]);
    expect(fetchAllBreeds).toHaveBeenCalledTimes(1);
  });

  it('refreshes on return to the foreground only when the data is stale and the device is online', async () => {
    const store = await relaunch();
    const fetchAllBreeds = jest.fn(working.fetchAllBreeds);
    const services = servicesWith({ ...working, fetchAllBreeds });
    await store.dispatch(readCache(services));
    const syncedAt = store.getState().sync.lastSyncedAt ?? 0;
    expect(await store.dispatch(syncIfStale(services, 30 * 60000, syncedAt + 60000))).toBe(false);
    store.dispatch(connectivityChanged(false));
    expect(await store.dispatch(syncIfStale(services, 30 * 60000, syncedAt + 3600000))).toBe(false);
    store.dispatch(connectivityChanged(true));
    expect(await store.dispatch(syncIfStale(services, 30 * 60000, syncedAt + 3600000))).toBe(true);
    expect(fetchAllBreeds).toHaveBeenCalledTimes(1);
  });

  it('reports an unreadable database instead of crashing', async () => {
    const store = createAppStore();
    await store.dispatch(readCache({ getDatabase: async () => { throw new Error('cannot open'); }, api: down }));
    expect(store.getState().breeds).toMatchObject({ cacheLoaded: true, cacheError: 'cannot open', items: [] });
  });
});
