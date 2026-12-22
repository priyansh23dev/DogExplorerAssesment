import { ApiError, backoffDelay, getJson } from '../api/client';
import { fetchAllBreeds, fetchBreedById, fetchGroups } from '../api/dogApi';
import groupsFixture from './fixtures/groups.json';
import { fakeBreedsServer, noWait, rawBreed } from './helpers/factories';

const base = { baseUrl: 'https://api.test/v2', pageSize: 48, ...noWait };

describe('pagination', () => {
  it('fetches all six pages of 283 records and merges them', async () => {
    const server = fakeBreedsServer(283);
    const progress: [number, number][] = [];
    const result = await fetchAllBreeds({
      ...base,
      fetchImpl: server.fetchImpl,
      onProgress: (done, total) => progress.push([done, total]),
    });
    expect(result.totalPages).toBe(6);
    expect(result.breeds).toHaveLength(283);
    expect(new Set(result.breeds.map(item => item.id)).size).toBe(283);
    expect(result.expectedRecords).toBe(283);
    expect(result.failedPages).toEqual([]);
    expect(server.calls).toHaveLength(6);
    expect(server.calls[0]).toBe('https://api.test/v2/breeds?page[number]=1&page[size]=48');
    expect(progress[progress.length - 1]).toEqual([6, 6]);
    // Merged in page order, whatever order the requests finished in.
    expect(result.breeds[0].id).toBe('breed-1');
    expect(result.breeds[282].id).toBe('breed-283');
  });

  it('takes the page count from the API metadata, not from a constant', async () => {
    const server = fakeBreedsServer(283);
    const result = await fetchAllBreeds({ ...base, pageSize: 30, fetchImpl: server.fetchImpl });
    expect(result.totalPages).toBe(10);
    expect(result.breeds).toHaveLength(283);

    const grown = fakeBreedsServer(500);
    expect((await fetchAllBreeds({ ...base, fetchImpl: grown.fetchImpl })).breeds).toHaveLength(500);
  });

  it('follows "next" when the API does not say which page is last', async () => {
    const server = fakeBreedsServer(100, { omitLast: true });
    const result = await fetchAllBreeds({
      ...base,
      fetchImpl: async url => {
        const response = await server.fetchImpl(url);
        const body = (await response.json()) as { meta: { pagination: Record<string, number> } };
        delete body.meta.pagination.records;
        return { ...response, json: async () => body };
      },
    });
    expect(result.breeds).toHaveLength(100);
    expect(result.totalPages).toBe(3);
  });

  it('handles a single page', async () => {
    const server = fakeBreedsServer(10);
    const result = await fetchAllBreeds({ ...base, fetchImpl: server.fetchImpl });
    expect(result.totalPages).toBe(1);
    expect(result.breeds).toHaveLength(10);
    expect(server.calls).toHaveLength(1);
  });
});

describe('duplicate prevention', () => {
  it('keeps one record when the same id appears on two pages', async () => {
    // Page 2 repeats the last record of page 1, as happens when a row is inserted mid-sync.
    const server = fakeBreedsServer(96, { record: index => rawBreed(index === 49 ? 48 : index) });
    const result = await fetchAllBreeds({ ...base, fetchImpl: server.fetchImpl });
    expect(result.duplicates).toBe(1);
    expect(result.breeds).toHaveLength(95);
    expect(result.breeds.filter(item => item.id === 'breed-48')).toHaveLength(1);
  });
});

describe('retry with exponential backoff', () => {
  it('doubles the delay on each retry', () => {
    expect([1, 2, 3].map(attempt => backoffDelay(attempt, 600, () => 0))).toEqual([600, 1200, 2400]);
    expect(backoffDelay(1, 600, () => 1)).toBe(750);
  });

  it('retries a failing page and succeeds', async () => {
    const waits: number[] = [];
    const server = fakeBreedsServer(96, {
      respond: (page, attempt) => (page === 2 && attempt <= 2 ? { status: 503 } : undefined),
    });
    const result = await fetchAllBreeds({
      ...base,
      fetchImpl: server.fetchImpl,
      retries: 3,
      baseDelayMs: 100,
      random: () => 0,
      sleep: async ms => {
        waits.push(ms);
      },
    });
    expect(result.failedPages).toEqual([]);
    expect(result.breeds).toHaveLength(96);
    expect(waits).toEqual([100, 200]);
  });

  it('retries network errors, then gives up with the last error', async () => {
    let calls = 0;
    const attempt = getJson('https://api.test', {
      ...noWait,
      retries: 2,
      fetchImpl: async () => {
        calls += 1;
        throw new TypeError('Network request failed');
      },
    });
    await expect(attempt).rejects.toMatchObject({ name: 'ApiError', retryable: true });
    expect(calls).toBe(3);
  });

  it('does not retry a 404', async () => {
    let calls = 0;
    const attempt = getJson('https://api.test', {
      ...noWait,
      fetchImpl: async () => {
        calls += 1;
        return { ok: false, status: 404, json: async () => ({}) };
      },
    });
    await expect(attempt).rejects.toBeInstanceOf(ApiError);
    expect(calls).toBe(1);
  });
});

describe('partial API failures', () => {
  it('returns the pages that arrived and names the ones that did not', async () => {
    const server = fakeBreedsServer(283, { respond: page => (page === 4 ? { status: 500 } : undefined) });
    const result = await fetchAllBreeds({ ...base, fetchImpl: server.fetchImpl, retries: 1 });
    expect(result.failedPages).toEqual([4]);
    expect(result.totalPages).toBe(6);
    expect(result.breeds).toHaveLength(283 - 48);
    expect(result.expectedRecords).toBe(283);
  });

  it('fails outright when the first page cannot be fetched', async () => {
    const server = fakeBreedsServer(283, { respond: page => (page === 1 ? { status: 500 } : undefined) });
    await expect(fetchAllBreeds({ ...base, fetchImpl: server.fetchImpl, retries: 1 })).rejects.toBeInstanceOf(ApiError);
  });
});

describe('other endpoints', () => {
  it('fetches the groups', async () => {
    const groups = await fetchGroups({
      ...base,
      fetchImpl: async () => ({ ok: true, status: 200, json: async () => groupsFixture }),
    });
    expect(groups).toHaveLength(9);
  });

  it('fetches one breed by id', async () => {
    const urls: string[] = [];
    const breed = await fetchBreedById('breed-5', {
      ...base,
      fetchImpl: async url => {
        urls.push(url);
        return { ok: true, status: 200, json: async () => ({ data: rawBreed(5) }) };
      },
    });
    expect(urls).toEqual(['https://api.test/v2/breeds/breed-5']);
    expect(breed.name).toBe('Breed 005');
  });
});
