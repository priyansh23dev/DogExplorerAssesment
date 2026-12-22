import { config } from '../config';
import type { Breed, BreedGroup } from '../types/domain';
import { getJson, type RequestOptions } from './client';
import { parseBreedDetail, parseBreedList, parseGroupList, type ParsedList } from './parsers';

export interface DogApiOptions extends RequestOptions {
  baseUrl?: string;
  pageSize?: number;
  pageConcurrency?: number;
  onProgress?: (done: number, total: number) => void;
}

const defaults = (options: DogApiOptions) => ({
  retries: config.retries,
  baseDelayMs: config.retryBaseDelayMs,
  timeoutMs: config.requestTimeoutMs,
  ...options,
  baseUrl: options.baseUrl ?? config.apiBaseUrl,
  pageSize: options.pageSize ?? config.pageSize,
  pageConcurrency: options.pageConcurrency ?? config.pageConcurrency,
});

export async function fetchBreedsPage(page: number, options: DogApiOptions = {}): Promise<ParsedList<Breed>> {
  const o = defaults(options);
  const url = `${o.baseUrl}/breeds?page[number]=${page}&page[size]=${o.pageSize}`;
  return parseBreedList(await getJson(url, o));
}

export async function fetchBreedById(id: string, options: DogApiOptions = {}): Promise<Breed> {
  const o = defaults(options);
  return parseBreedDetail(await getJson(`${o.baseUrl}/breeds/${encodeURIComponent(id)}`, o));
}

/** All groups. The endpoint answers in one page today (9 groups), but later pages are followed if it ever splits. */
export async function fetchGroups(options: DogApiOptions = {}): Promise<BreedGroup[]> {
  const o = defaults(options);
  const byId = new Map<string, BreedGroup>();
  let page = 1;
  for (let guard = 0; guard < 20; guard += 1) {
    const parsed = parseGroupList(await getJson(`${o.baseUrl}/groups?page[number]=${page}`, o));
    parsed.items.forEach(group => byId.set(group.id, group));
    const next = parsed.pagination?.next;
    if (!next || next <= page) break;
    page = next;
  }
  return [...byId.values()];
}

export interface AllBreedsResult {
  /** Unique by id, in API order. */
  breeds: Breed[];
  totalPages: number;
  /** Pages that still failed after their retries. */
  failedPages: number[];
  /** `meta.pagination.records` from the first page, when the API sent it. */
  expectedRecords: number | null;
  /** Records dropped because they had no id or name. */
  invalidRecords: number;
  /** Records that arrived more than once (same id on two pages). */
  duplicates: number;
}

/**
 * Fetches every page of /breeds and merges them.
 *
 * The page count comes from the API's own metadata (`meta.pagination.last`,
 * 6 at 48 per page on 2026-12-22), never from a constant. If `last` is absent,
 * it is derived from `records`; if that is absent too, pages are followed
 * through `next` until there is none.
 *
 * Page 1 failing is fatal (nothing is known without it). Any later page
 * failing is reported in `failedPages` and the other pages are still returned.
 */
export async function fetchAllBreeds(options: DogApiOptions = {}): Promise<AllBreedsResult> {
  const o = defaults(options);
  const byId = new Map<string, Breed>();
  let invalidRecords = 0;
  let duplicates = 0;
  const merge = (parsed: ParsedList<Breed>) => {
    invalidRecords += parsed.invalid;
    for (const breed of parsed.items) {
      if (byId.has(breed.id)) duplicates += 1;
      else byId.set(breed.id, breed);
    }
  };

  const first = await fetchBreedsPage(1, o);
  merge(first);
  const expectedRecords = first.pagination?.records ?? null;
  const declaredLast =
    first.pagination?.last ??
    (expectedRecords != null && !first.pagination?.next ? 1 : undefined) ??
    (expectedRecords != null ? Math.ceil(expectedRecords / o.pageSize) : undefined);

  const failedPages: number[] = [];
  let totalPages = 1;

  if (declaredLast != null) {
    totalPages = Math.max(1, Math.min(declaredLast, 200));
    o.onProgress?.(1, totalPages);
    const pending: number[] = [];
    for (let page = 2; page <= totalPages; page += 1) pending.push(page);
    const results = new Map<number, ParsedList<Breed>>();
    let done = 1;
    const worker = async () => {
      for (;;) {
        const page = pending.shift();
        if (page === undefined) return;
        try {
          results.set(page, await fetchBreedsPage(page, o));
        } catch {
          failedPages.push(page);
        }
        done += 1;
        o.onProgress?.(done, totalPages);
      }
    };
    await Promise.all(Array.from({ length: Math.max(1, o.pageConcurrency) }, worker));
    // Merge in page order so the result does not depend on which request finished first.
    [...results.keys()].sort((a, b) => a - b).forEach(page => merge(results.get(page) as ParsedList<Breed>));
  } else {
    let next = first.pagination?.next;
    while (next && next > totalPages && totalPages < 200) {
      const page: number = next;
      try {
        const parsed = await fetchBreedsPage(page, o);
        totalPages = page;
        merge(parsed);
        next = parsed.pagination?.next;
      } catch {
        failedPages.push(page);
        break;
      }
      o.onProgress?.(totalPages, totalPages + (next ? 1 : 0));
    }
  }

  return {
    breeds: [...byId.values()],
    totalPages,
    failedPages: failedPages.sort((a, b) => a - b),
    expectedRecords,
    invalidRecords,
    duplicates,
  };
}
