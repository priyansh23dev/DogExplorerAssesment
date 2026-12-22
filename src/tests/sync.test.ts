import { ApiError } from '../api/client';
import { countBreeds, loadBreed, loadGroups, loadSummaries } from '../database/breedRepository';
import { synchronize, type SyncApi } from '../database/sync';
import { loadSyncMeta } from '../database/syncMetaRepository';
import { allBreeds, breed, GROUPS } from './helpers/factories';
import { createMemoryDb, type TestDatabase } from './helpers/memoryDb';

const many = (count: number, from = 1) => Array.from({ length: count }, (_, index) => breed(from + index));
const apiOf = (parts: Partial<SyncApi>): SyncApi => ({
  fetchGroups: async () => GROUPS,
  fetchAllBreeds: async () => allBreeds(many(10)),
  ...parts,
});
const offline: SyncApi = {
  fetchGroups: async () => { throw new ApiError('Network request failed', null, true); },
  fetchAllBreeds: async () => { throw new ApiError('Network request failed', null, true); },
};

let db: TestDatabase;
beforeEach(async () => {
  db = await createMemoryDb();
});
afterEach(() => db.close());

describe('a complete sync', () => {
  it('stores every breed and group and stamps the time', async () => {
    const outcome = await synchronize(db, apiOf({}), { now: () => 7000 });
    expect(outcome).toMatchObject({ status: 'success', savedBreeds: 10, removedBreeds: 0, warning: null });
    expect(await countBreeds(db)).toBe(10);
    expect(await loadGroups(db)).toHaveLength(2);
    expect(await loadSyncMeta(db)).toMatchObject({
      lastSuccessAt: 7000, lastAttemptAt: 7000, lastStatus: 'success', lastError: null, remoteRecords: 10,
    });
  });

  it('does not duplicate anything when run again', async () => {
    await synchronize(db, apiOf({}));
    await synchronize(db, apiOf({}));
    expect(await countBreeds(db)).toBe(10);
    expect(await db.query('SELECT id FROM breed_images')).toHaveLength(10);
  });

  it('updates changed records and removes ones the API no longer has', async () => {
    await synchronize(db, apiOf({}));
    const next = [...many(8), breed(11, { name: 'Newcomer' })];
    next[0] = breed(1, { name: 'Renamed' });
    const outcome = await synchronize(db, apiOf({ fetchAllBreeds: async () => allBreeds(next) }));
    expect(outcome.removedBreeds).toBe(2);
    expect(await countBreeds(db)).toBe(9);
    expect((await loadBreed(db, 'breed-1'))?.name).toBe('Renamed');
    expect(await loadBreed(db, 'breed-9')).toBeNull();
    expect(await loadBreed(db, 'breed-11')).not.toBeNull();
    expect(await db.query("SELECT id FROM breed_images WHERE breed_id IN ('breed-9', 'breed-10')")).toHaveLength(0);
  });
});

describe('a failed sync preserves the stored records', () => {
  beforeEach(async () => {
    await synchronize(db, apiOf({}), { now: () => 1000 });
  });

  it('keeps every record when the network is down', async () => {
    const before = await loadSummaries(db);
    await expect(synchronize(db, offline, { now: () => 2000 })).rejects.toThrow('Network request failed');
    expect(await loadSummaries(db)).toEqual(before);
    expect(await loadBreed(db, 'breed-3')).toEqual(breed(3));
    expect(await loadSyncMeta(db)).toMatchObject({
      lastSuccessAt: 1000, lastAttemptAt: 2000, lastStatus: 'error', lastError: 'Network request failed',
    });
  });

  it('keeps every record when the API answers with nothing', async () => {
    await expect(
      synchronize(db, apiOf({ fetchAllBreeds: async () => allBreeds([]) })),
    ).rejects.toThrow('no breeds');
    expect(await countBreeds(db)).toBe(10);
  });

  it('rolls the whole write back when the database fails half-way', async () => {
    const before = await loadSummaries(db);
    const changed = many(10).map(item => ({ ...item, name: `Changed ${item.id}` }));
    db.failNextBatch();
    await expect(
      synchronize(db, apiOf({ fetchAllBreeds: async () => allBreeds(changed.slice(0, 4)) }), { now: () => 3000 }),
    ).rejects.toThrow('disk I/O error');
    expect(await loadSummaries(db)).toEqual(before);
    expect(await loadSyncMeta(db)).toMatchObject({ lastSuccessAt: 1000, lastStatus: 'error', lastError: 'disk I/O error' });
  });
});

describe('a partial sync', () => {
  beforeEach(async () => {
    await synchronize(db, apiOf({}), { now: () => 1000 });
  });

  it('saves what arrived and deletes nothing when a page failed', async () => {
    const arrived = [breed(1, { name: 'Renamed' }), breed(2), breed(20)];
    const outcome = await synchronize(
      db,
      apiOf({ fetchAllBreeds: async () => allBreeds(arrived, { totalPages: 6, failedPages: [3, 5], expectedRecords: 283 }) }),
      { now: () => 2000 },
    );
    expect(outcome.status).toBe('partial');
    expect(outcome.removedBreeds).toBe(0);
    expect(outcome.warning).toBe('Pages 3, 5 of 6 could not be loaded, so 3 of 283 breeds were updated.');
    expect(await countBreeds(db)).toBe(11);
    expect((await loadBreed(db, 'breed-1'))?.name).toBe('Renamed');
    // The last COMPLETE sync time is not moved by a partial one.
    expect(await loadSyncMeta(db)).toMatchObject({ lastSuccessAt: 1000, lastAttemptAt: 2000, lastStatus: 'partial' });
  });

  it('deletes nothing when fewer records arrived than the API announced', async () => {
    const outcome = await synchronize(db, apiOf({ fetchAllBreeds: async () => allBreeds(many(4), { expectedRecords: 10 }) }));
    expect(outcome.status).toBe('partial');
    expect(outcome.warning).toBe('Only 4 of 10 breeds were updated.');
    expect(await countBreeds(db)).toBe(10);
  });

  it('keeps the stored groups when the groups request failed', async () => {
    const outcome = await synchronize(
      db,
      apiOf({ fetchGroups: async () => { throw new Error('timeout'); }, fetchAllBreeds: async () => allBreeds(many(5)) }),
    );
    expect(outcome.status).toBe('partial');
    expect(outcome.warning).toBe('The breed groups could not be refreshed.');
    expect(await loadGroups(db)).toHaveLength(2);
    expect(await countBreeds(db)).toBe(10);
  });
});
