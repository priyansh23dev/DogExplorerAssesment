import type { AllBreedsResult } from '../../api/dogApi';
import type { FetchLike } from '../../api/client';
import type { Breed, BreedGroup } from '../../types/domain';

/** A raw API breed resource, shaped like the live API's. */
export function rawBreed(index: number, overrides: Record<string, unknown> = {}, groupId = 'group-1') {
  return {
    id: `breed-${index}`,
    type: 'breed',
    attributes: {
      name: `Breed ${String(index).padStart(3, '0')}`,
      description: `Description ${index}`,
      life: { min: 10, max: 14 },
      male_weight: { min: 20, max: 30 },
      female_weight: { min: 18, max: 26 },
      hypoallergenic: false,
      male_height: { min: 50, max: 60 },
      female_height: { min: 48, max: 56 },
      origin: { era: '19th century', region: 'Western Europe', country: 'France' },
      coat: { type: 'double', colors: ['black'], length: 'medium' },
      traits: {
        energy: 3, barking: 3, drooling: 1, grooming: 3, shedding: 2,
        temperament: ['loyal'], trainability: 4, good_with_dogs: 3,
        exercise_minutes: 60, apartment_friendly: 2, good_with_children: 4, good_with_strangers: 3,
      },
      other_names: [`Alias ${index}`],
      recognized_by: ['AKC', 'FCI'],
      sources: [{ url: 'https://example.org/standard.pdf', title: 'Standard' }],
      images: [
        {
          id: `image-${index}-a`,
          url: `https://images.example/${index}/original`,
          thumb: `https://images.example/${index}/thumb`,
          medium: `https://images.example/${index}/medium`,
          large: `https://images.example/${index}/large`,
          attribution: {
            author: 'A. Photographer', license: 'CC BY-SA 4.0',
            license_url: 'https://creativecommons.org/licenses/by-sa/4.0',
            source: 'wikimedia_commons', source_url: `https://commons.example/File:${index}.jpg`,
          },
        },
      ],
      ...overrides,
    },
    relationships: { group: { data: { id: groupId, type: 'group' } } },
  };
}

export function breed(index: number, changes: Partial<Breed> = {}): Breed {
  return {
    id: `breed-${index}`,
    name: `Breed ${String(index).padStart(3, '0')}`,
    description: `Description ${index}`,
    groupId: 'group-1',
    hypoallergenic: false,
    life: { min: 10, max: 14 },
    maleWeight: { min: 20, max: 30 },
    femaleWeight: { min: 18, max: 26 },
    maleHeight: { min: 50, max: 60 },
    femaleHeight: { min: 48, max: 56 },
    origin: { era: '19th century', region: 'Western Europe', country: 'France' },
    coat: { type: 'double', length: 'medium', colors: ['black'] },
    traits: {
      energy: 3, trainability: 4, goodWithChildren: 4, goodWithDogs: 3, goodWithStrangers: 3,
      apartmentFriendly: 2, barking: 3, shedding: 2, grooming: 3, drooling: 1,
      exerciseMinutes: 60, temperament: ['loyal'],
    },
    otherNames: [`Alias ${index}`],
    recognizedBy: ['AKC', 'FCI'],
    sources: [{ url: 'https://example.org/standard.pdf', title: 'Standard' }],
    images: [
      {
        id: `image-${index}-a`,
        url: `https://images.example/${index}/original`,
        thumb: `https://images.example/${index}/thumb`,
        medium: `https://images.example/${index}/medium`,
        large: `https://images.example/${index}/large`,
        attribution: {
          author: 'A. Photographer', license: 'CC BY-SA 4.0',
          licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
          source: 'wikimedia_commons', sourceUrl: `https://commons.example/File:${index}.jpg`,
        },
      },
    ],
    ...changes,
  };
}

export const GROUPS: BreedGroup[] = [
  { id: 'group-1', name: 'Herding Group' },
  { id: 'group-2', name: 'Toy Group' },
];

export const allBreeds = (breeds: Breed[], changes: Partial<AllBreedsResult> = {}): AllBreedsResult => ({
  breeds,
  totalPages: 1,
  failedPages: [],
  expectedRecords: breeds.length,
  invalidRecords: 0,
  duplicates: 0,
  ...changes,
});

export interface FakeServer {
  fetchImpl: FetchLike;
  /** Every URL requested, in order. */
  calls: string[];
}

/**
 * A fake of the paginated /breeds endpoint: `total` records, `size` per page,
 * with the same `meta.pagination` keys the real API sends. `respond` may
 * override a response for a given page and attempt.
 */
export function fakeBreedsServer(
  total: number,
  options: {
    respond?: (page: number, attempt: number) => { status: number; body?: unknown } | undefined;
    record?: (index: number) => unknown;
    omitLast?: boolean;
  } = {},
): FakeServer {
  const calls: string[] = [];
  const attempts = new Map<number, number>();
  const fetchImpl: FetchLike = async url => {
    calls.push(url);
    const page = Number(/page\[number\]=(\d+)/.exec(url)?.[1] ?? 1);
    const size = Number(/page\[size\]=(\d+)/.exec(url)?.[1] ?? 30);
    const attempt = (attempts.get(page) ?? 0) + 1;
    attempts.set(page, attempt);
    const custom = options.respond?.(page, attempt);
    if (custom) {
      return { ok: custom.status >= 200 && custom.status < 300, status: custom.status, json: async () => custom.body };
    }
    const last = Math.max(1, Math.ceil(total / size));
    const start = (page - 1) * size;
    const data: unknown[] = [];
    for (let index = start; index < Math.min(total, start + size); index += 1) {
      data.push(options.record ? options.record(index + 1) : rawBreed(index + 1));
    }
    const pagination: Record<string, number> = { current: page, records: total };
    if (page > 1) Object.assign(pagination, { first: 1, prev: page - 1 });
    if (page < last) {
      pagination.next = page + 1;
      if (!options.omitLast) pagination.last = last;
    }
    return { ok: true, status: 200, json: async () => ({ data, meta: { pagination }, links: {} }) };
  };
  return { fetchImpl, calls };
}

export const noWait = { sleep: async () => undefined, random: () => 0 };
