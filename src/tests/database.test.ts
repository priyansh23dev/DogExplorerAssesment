import { parseBreedList } from '../api/parsers';
import { countBreeds, groupStatements, loadBreed, loadGroups, loadSummaries, saveBreed } from '../database/breedRepository';
import { loadImageCache, writeImageCache } from '../database/imageCacheRepository';
import { migrate, SCHEMA_VERSION } from '../database/schema';
import { loadThemeChoice, saveThemeChoice } from '../database/settingsRepository';
import { loadSyncMeta, saveSyncMeta } from '../database/syncMetaRepository';
import page1 from './fixtures/breedsPage1.sample.json';
import { breed, GROUPS } from './helpers/factories';
import { createMemoryDb, type TestDatabase } from './helpers/memoryDb';

let db: TestDatabase;
beforeEach(async () => {
  db = await createMemoryDb();
});
afterEach(() => db.close());

describe('SQLite persistence', () => {
  it('creates the schema once and records its version', async () => {
    await migrate(db);
    const [row] = await db.query('PRAGMA user_version');
    expect(Number(row.user_version)).toBe(SCHEMA_VERSION);
  });

  it('returns a saved breed exactly as it was parsed from the API', async () => {
    const real = parseBreedList(page1).items;
    for (const item of real) await saveBreed(db, item, 1000);
    for (const item of real) expect(await loadBreed(db, item.id)).toEqual(item);
  });

  it('keeps image order and every attribution field', async () => {
    const original = breed(1);
    const second = { ...original.images[0], id: 'image-1-b', thumb: null, attribution: {
      author: null, license: 'CC0', licenseUrl: null, source: 'flickr', sourceUrl: 'https://flickr.example/1' } };
    await saveBreed(db, { ...original, images: [original.images[0], second] });
    const loaded = await loadBreed(db, 'breed-1');
    expect(loaded?.images.map(image => image.id)).toEqual(['image-1-a', 'image-1-b']);
    expect(loaded?.images[1].attribution).toEqual(second.attribution);
    expect(loaded?.images[0].attribution.author).toBe('A. Photographer');
  });

  it('keeps null values as null', async () => {
    const empty = breed(2, {
      description: null, groupId: null, hypoallergenic: null,
      life: { min: null, max: null }, maleWeight: { min: null, max: null }, femaleWeight: { min: null, max: null },
      maleHeight: { min: 50, max: null }, origin: { era: null, region: null, country: null },
      coat: { type: null, length: null, colors: [] }, otherNames: [], recognizedBy: [], sources: [], images: [],
    });
    await saveBreed(db, empty);
    expect(await loadBreed(db, 'breed-2')).toEqual(empty);
    const [summary] = await loadSummaries(db);
    expect(summary).toMatchObject({ size: null, thumbUrl: null, hypoallergenic: null, groupId: null });
  });

  it('is normalised by breed id: saving again updates, never duplicates', async () => {
    await saveBreed(db, breed(1));
    await saveBreed(db, breed(1, { name: 'Renamed', images: [] }));
    expect(await countBreeds(db)).toBe(1);
    expect((await loadBreed(db, 'breed-1'))?.name).toBe('Renamed');
    expect(await db.query('SELECT id FROM breed_images')).toHaveLength(0);
  });

  it('loads list rows in name order with the derived fields', async () => {
    await saveBreed(db, breed(1, { name: 'zebra hound' }));
    await saveBreed(db, breed(2, { name: 'Alpine Dog', maleWeight: { min: 50, max: 70 } }));
    const summaries = await loadSummaries(db);
    expect(summaries.map(item => item.name)).toEqual(['Alpine Dog', 'zebra hound']);
    expect(summaries[0]).toMatchObject({
      size: 'giant', thumbUrl: 'https://images.example/2/thumb', coatLength: 'medium',
      hypoallergenic: false, goodWithChildren: 4, searchText: 'alpine dog | alias 2',
    });
  });

  it('stores groups', async () => {
    await db.batch(groupStatements(GROUPS));
    await db.batch(groupStatements([{ id: 'group-1', name: 'Herding' }]));
    expect(await loadGroups(db)).toEqual([{ id: 'group-1', name: 'Herding' }, { id: 'group-2', name: 'Toy Group' }]);
  });

  it('returns null for an unknown breed', async () => {
    expect(await loadBreed(db, 'missing')).toBeNull();
  });

  it('persists sync metadata field by field', async () => {
    expect(await loadSyncMeta(db)).toEqual({
      lastSuccessAt: null, lastAttemptAt: null, lastStatus: 'idle', lastError: null, remoteRecords: null,
    });
    await saveSyncMeta(db, { lastSuccessAt: 5000, lastAttemptAt: 5000, lastStatus: 'success', remoteRecords: 283 });
    await saveSyncMeta(db, { lastAttemptAt: 9000, lastStatus: 'error', lastError: 'Network request failed' });
    expect(await loadSyncMeta(db)).toEqual({
      lastSuccessAt: 5000, lastAttemptAt: 9000, lastStatus: 'error',
      lastError: 'Network request failed', remoteRecords: 283,
    });
  });

  it('remembers the chosen theme, and has none until one is chosen', async () => {
    expect(await loadThemeChoice(db)).toBeNull();
    await saveThemeChoice(db, 'dark');
    await saveThemeChoice(db, 'light');
    expect(await loadThemeChoice(db)).toBe('light');
  });

  it('upgrades a database created by the first version without losing breeds', async () => {
    await saveBreed(db, breed(1));
    await db.run('DROP TABLE app_settings');
    await db.run('PRAGMA user_version = 1');
    await migrate(db);
    expect(await countBreeds(db)).toBe(1);
    expect(await loadThemeChoice(db)).toBeNull();
  });

  it('persists the image cache index', async () => {
    await writeImageCache(db, { upsert: [
      { url: 'u1', fileName: 'a.img', bytes: 10, lastAccess: 1 },
      { url: 'u2', fileName: 'b.img', bytes: 20, lastAccess: 2 },
    ] });
    await writeImageCache(db, { remove: ['u1'], upsert: [{ url: 'u2', fileName: 'b.img', bytes: 20, lastAccess: 9 }] });
    expect(await loadImageCache(db)).toEqual([{ url: 'u2', fileName: 'b.img', bytes: 20, lastAccess: 9 }]);
  });
});
