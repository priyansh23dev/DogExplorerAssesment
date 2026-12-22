import type { CachedImageRow } from '../database/imageCacheRepository';

/** File operations the cache needs; react-native-blob-util on device, a fake in tests. */
export interface ImageFileSystem {
  /** Absolute folder the files live in. It can change between launches on iOS. */
  directory: string;
  ensureDirectory(): Promise<void>;
  /** Downloads `url` to `path` and returns the size in bytes. Rejects on any failure. */
  download(url: string, path: string): Promise<number>;
  remove(path: string): Promise<void>;
  exists(path: string): Promise<boolean>;
}

export interface ImageCacheStore {
  load(): Promise<CachedImageRow[]>;
  write(changes: { upsert?: CachedImageRow[]; remove?: string[] }): Promise<void>;
}

/** Stable, file-system-safe name for a URL (two 32-bit FNV-1a passes, hex). */
export function fileNameFor(url: string): string {
  let a = 0x811c9dc5;
  let b = 0x01000193;
  for (let index = 0; index < url.length; index += 1) {
    const code = url.charCodeAt(index);
    a = Math.imul(a ^ code, 0x01000193);
    b = Math.imul(b ^ code, 0x811c9dc5) + index;
  }
  const hex = (value: number) => (value >>> 0).toString(16).padStart(8, '0');
  return `${hex(a)}${hex(b)}${url.length.toString(16)}.img`;
}

/**
 * Disk cache for images, with a size limit.
 *
 *  - An image is downloaded only when a component on screen asks for it
 *    (`ensure`). Synchronisation downloads no images at all.
 *  - Each URL is downloaded once: concurrent requests share one download.
 *  - At most `concurrency` downloads run at a time.
 *  - When the total passes `limitBytes`, the least recently used files are
 *    deleted until it fits again.
 *  - The index lives in SQLite (table image_cache) and stores file NAMES, not
 *    paths, so it survives the cache folder moving.
 */
export class ImageCache {
  private entries = new Map<string, CachedImageRow>();
  private inFlight = new Map<string, Promise<string>>();
  private waiting: (() => void)[] = [];
  private active = 0;
  private totalBytes = 0;
  private touched = new Set<string>();
  private ready: Promise<void> | null = null;

  constructor(
    private readonly fs: ImageFileSystem,
    private readonly store: ImageCacheStore,
    private readonly limitBytes: number,
    private readonly concurrency = 4,
    private readonly now: () => number = Date.now,
  ) {}

  /** Loads the index. Called once at start; later calls return the same promise. */
  init(): Promise<void> {
    if (!this.ready) {
      this.ready = (async () => {
        await this.fs.ensureDirectory();
        const rows = await this.store.load();
        rows.forEach(row => {
          this.entries.set(row.url, row);
          this.totalBytes += row.bytes;
        });
      })().catch(() => undefined);
    }
    return this.ready;
  }

  get sizeBytes(): number {
    return this.totalBytes;
  }

  private pathOf(row: CachedImageRow): string {
    return `${this.fs.directory}/${row.fileName}`;
  }

  /** The local path if the image is already on disk, else null. Synchronous, for first render. */
  peek(url: string): string | null {
    const row = this.entries.get(url);
    if (!row) return null;
    row.lastAccess = this.now();
    this.touched.add(url);
    return this.pathOf(row);
  }

  /** The local path of the image, downloading it first if needed. */
  ensure(url: string): Promise<string> {
    const cached = this.peek(url);
    if (cached) return Promise.resolve(cached);
    const running = this.inFlight.get(url);
    if (running) return running;
    const task = this.schedule(() => this.download(url)).finally(() => this.inFlight.delete(url));
    this.inFlight.set(url, task);
    return task;
  }

  /** Forgets an entry whose file turned out to be missing or unreadable. */
  async invalidate(url: string): Promise<void> {
    const row = this.entries.get(url);
    if (!row) return;
    this.entries.delete(url);
    this.touched.delete(url);
    this.totalBytes -= row.bytes;
    await this.fs.remove(this.pathOf(row)).catch(() => undefined);
    await this.store.write({ remove: [url] }).catch(() => undefined);
  }

  private async schedule<T>(job: () => Promise<T>): Promise<T> {
    await this.init();
    if (this.active >= this.concurrency) {
      await new Promise<void>(resolve => this.waiting.push(resolve));
    }
    this.active += 1;
    try {
      return await job();
    } finally {
      this.active -= 1;
      this.waiting.shift()?.();
    }
  }

  private async download(url: string): Promise<string> {
    // The index may have finished loading while this request waited its turn.
    const known = this.peek(url);
    if (known) return known;
    const fileName = fileNameFor(url);
    const path = `${this.fs.directory}/${fileName}`;
    let bytes: number;
    try {
      bytes = await this.fs.download(url, path);
    } catch (error: unknown) {
      await this.fs.remove(path).catch(() => undefined);
      throw error;
    }
    const row: CachedImageRow = { url, fileName, bytes, lastAccess: this.now() };
    this.entries.set(url, row);
    this.totalBytes += bytes;
    const removed = await this.evict(url);
    // Re-dated entries ride along with this write, so reads cost no writes of their own.
    const upsert = [row, ...[...this.touched].flatMap(key => this.entries.get(key) ?? [])];
    this.touched.clear();
    await this.store.write({ upsert, remove: removed }).catch(() => undefined);
    return path;
  }

  /** Deletes least-recently-used files until the cache fits; never the one just added. */
  private async evict(keep: string): Promise<string[]> {
    if (this.totalBytes <= this.limitBytes) return [];
    const oldestFirst = [...this.entries.values()]
      .filter(row => row.url !== keep)
      .sort((a, b) => a.lastAccess - b.lastAccess);
    const removed: string[] = [];
    for (const row of oldestFirst) {
      if (this.totalBytes <= this.limitBytes) break;
      this.entries.delete(row.url);
      this.touched.delete(row.url);
      this.totalBytes -= row.bytes;
      removed.push(row.url);
      await this.fs.remove(this.pathOf(row)).catch(() => undefined);
    }
    return removed;
  }
}
