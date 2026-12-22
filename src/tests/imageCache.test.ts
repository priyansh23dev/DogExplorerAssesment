import type { CachedImageRow } from '../database/imageCacheRepository';
import { fileNameFor, ImageCache, type ImageCacheStore, type ImageFileSystem } from '../utils/imageCache';

function setup(limitBytes: number, sizes: Record<string, number> = {}) {
  const files = new Set<string>();
  const downloads: string[] = [];
  const rows = new Map<string, CachedImageRow>();
  let clock = 0;
  const fs: ImageFileSystem = {
    directory: '/cache/dog-images',
    ensureDirectory: async () => undefined,
    download: async (url, path) => {
      downloads.push(url);
      if (url.includes('broken')) throw new Error('404');
      files.add(path);
      return sizes[url] ?? 100;
    },
    remove: async path => { files.delete(path); },
    exists: async path => files.has(path),
  };
  const store: ImageCacheStore = {
    load: async () => [...rows.values()].map(row => ({ ...row })),
    write: async ({ upsert = [], remove = [] }) => {
      remove.forEach(url => rows.delete(url));
      upsert.forEach(row => rows.set(row.url, { ...row }));
    },
  };
  const make = () => new ImageCache(fs, store, limitBytes, 2, () => (clock += 1));
  return { cache: make(), make, files, downloads, rows };
}

describe('image cache', () => {
  it('downloads an image once and serves it from disk afterwards', async () => {
    const { cache, downloads } = setup(1000);
    expect(cache.peek('https://img/a')).toBeNull();
    const [first, second] = await Promise.all([cache.ensure('https://img/a'), cache.ensure('https://img/a')]);
    expect(first).toBe(`/cache/dog-images/${fileNameFor('https://img/a')}`);
    expect(second).toBe(first);
    expect(await cache.ensure('https://img/a')).toBe(first);
    expect(cache.peek('https://img/a')).toBe(first);
    expect(downloads).toEqual(['https://img/a']);
  });

  it('remembers its files across launches', async () => {
    const { cache, make, downloads } = setup(1000);
    await cache.ensure('https://img/a');
    const next = make();
    await next.init();
    expect(next.peek('https://img/a')).not.toBeNull();
    expect(next.sizeBytes).toBe(100);
    expect(downloads).toHaveLength(1);
  });

  it('does not download again when asked before the index has loaded', async () => {
    const { cache, make, downloads } = setup(1000);
    await cache.ensure('https://img/a');
    const next = make(); // init() not awaited: the request arrives first
    expect(await next.ensure('https://img/a')).toContain(fileNameFor('https://img/a'));
    expect(downloads).toHaveLength(1);
  });

  it('stays under the limit by deleting the least recently used files', async () => {
    const { cache, files, rows } = setup(250);
    await cache.ensure('https://img/a');
    await cache.ensure('https://img/b');
    cache.peek('https://img/a'); // a is now more recent than b
    await cache.ensure('https://img/c');
    expect(cache.sizeBytes).toBe(200);
    expect(cache.peek('https://img/b')).toBeNull();
    expect(cache.peek('https://img/a')).not.toBeNull();
    expect(cache.peek('https://img/c')).not.toBeNull();
    expect(files.size).toBe(2);
    expect([...rows.keys()].sort()).toEqual(['https://img/a', 'https://img/c']);
  });

  it('keeps an image larger than the whole limit only until the next one', async () => {
    const { cache } = setup(150, { 'https://img/huge': 500 });
    await cache.ensure('https://img/huge');
    expect(cache.peek('https://img/huge')).not.toBeNull();
    await cache.ensure('https://img/a');
    expect(cache.peek('https://img/huge')).toBeNull();
    expect(cache.sizeBytes).toBe(100);
  });

  it('rejects a broken URL, stores nothing, and tries again when asked again', async () => {
    const { cache, files, downloads, rows } = setup(1000);
    await expect(cache.ensure('https://img/broken')).rejects.toThrow('404');
    expect(cache.peek('https://img/broken')).toBeNull();
    expect(files.size).toBe(0);
    expect(rows.size).toBe(0);
    await expect(cache.ensure('https://img/broken')).rejects.toThrow('404');
    expect(downloads).toHaveLength(2);
  });

  it('forgets an entry whose file went missing', async () => {
    const { cache, rows } = setup(1000);
    await cache.ensure('https://img/a');
    await cache.invalidate('https://img/a');
    expect(cache.peek('https://img/a')).toBeNull();
    expect(cache.sizeBytes).toBe(0);
    expect(rows.size).toBe(0);
  });

  it('gives different URLs different file names', () => {
    const names = new Set(Array.from({ length: 3000 }, (_, index) => fileNameFor(`https://images.dogapi.dog/${index}`)));
    expect(names.size).toBe(3000);
  });
});
