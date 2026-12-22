import type { ApiPagination } from '../types/api';
import type {
  Breed,
  BreedGroup,
  BreedImage,
  BreedSourceLink,
  BreedTraits,
  NumRange,
} from '../types/domain';

/**
 * Everything from the network arrives as `unknown` and is narrowed here.
 * A record that lacks an id or a name is dropped (and counted); any other
 * missing or wrongly typed field becomes null / an empty list, so one odd
 * value never costs the whole record.
 */
type Json = Record<string, unknown>;

export const isRecord = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const str = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : null;

const num = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

const bool = (value: unknown): boolean | null => (typeof value === 'boolean' ? value : null);

const strList = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.map(str).filter((item): item is string => item !== null)
    : [];

const field = (value: unknown, key: string): unknown => (isRecord(value) ? value[key] : undefined);

const range = (value: unknown): NumRange => ({
  min: num(field(value, 'min')),
  max: num(field(value, 'max')),
});

export function parseImage(value: unknown): BreedImage | null {
  if (!isRecord(value)) return null;
  const id = str(value.id);
  const image = {
    url: str(value.url),
    thumb: str(value.thumb),
    medium: str(value.medium),
    large: str(value.large),
  };
  // An image with no address in any size cannot be shown.
  if (!id || !(image.url || image.thumb || image.medium || image.large)) return null;
  const attribution = value.attribution;
  return {
    id,
    ...image,
    attribution: {
      author: str(field(attribution, 'author')),
      license: str(field(attribution, 'license')),
      licenseUrl: str(field(attribution, 'license_url')),
      source: str(field(attribution, 'source')),
      sourceUrl: str(field(attribution, 'source_url')),
    },
  };
}

function parseTraits(value: unknown): BreedTraits {
  return {
    energy: num(field(value, 'energy')),
    trainability: num(field(value, 'trainability')),
    goodWithChildren: num(field(value, 'good_with_children')),
    goodWithDogs: num(field(value, 'good_with_dogs')),
    goodWithStrangers: num(field(value, 'good_with_strangers')),
    apartmentFriendly: num(field(value, 'apartment_friendly')),
    barking: num(field(value, 'barking')),
    shedding: num(field(value, 'shedding')),
    grooming: num(field(value, 'grooming')),
    drooling: num(field(value, 'drooling')),
    exerciseMinutes: num(field(value, 'exercise_minutes')),
    temperament: strList(field(value, 'temperament')),
  };
}

function parseSources(value: unknown): BreedSourceLink[] {
  if (!Array.isArray(value)) return [];
  const links: BreedSourceLink[] = [];
  for (const item of value) {
    const url = str(field(item, 'url'));
    if (url) links.push({ url, title: str(field(item, 'title')) });
  }
  return links;
}

export function parseBreed(value: unknown): Breed | null {
  if (!isRecord(value)) return null;
  const id = str(value.id);
  const attributes = value.attributes;
  const name = str(field(attributes, 'name'));
  if (!id || !name) return null;

  const images: BreedImage[] = [];
  const seenImages = new Set<string>();
  const rawImages = field(attributes, 'images');
  if (Array.isArray(rawImages)) {
    for (const raw of rawImages) {
      const image = parseImage(raw);
      if (image && !seenImages.has(image.id)) {
        seenImages.add(image.id);
        images.push(image);
      }
    }
  }

  const origin = field(attributes, 'origin');
  const coat = field(attributes, 'coat');
  return {
    id,
    name,
    description: str(field(attributes, 'description')),
    groupId: str(field(field(field(value.relationships, 'group'), 'data'), 'id')),
    hypoallergenic: bool(field(attributes, 'hypoallergenic')),
    life: range(field(attributes, 'life')),
    maleWeight: range(field(attributes, 'male_weight')),
    femaleWeight: range(field(attributes, 'female_weight')),
    maleHeight: range(field(attributes, 'male_height')),
    femaleHeight: range(field(attributes, 'female_height')),
    origin: {
      era: str(field(origin, 'era')),
      region: str(field(origin, 'region')),
      country: str(field(origin, 'country')),
    },
    coat: {
      type: str(field(coat, 'type'))?.toLowerCase() ?? null,
      length: str(field(coat, 'length'))?.toLowerCase() ?? null,
      colors: strList(field(coat, 'colors')),
    },
    traits: parseTraits(field(attributes, 'traits')),
    otherNames: strList(field(attributes, 'other_names')),
    recognizedBy: strList(field(attributes, 'recognized_by')),
    sources: parseSources(field(attributes, 'sources')),
    images,
  };
}

export function parseGroup(value: unknown): BreedGroup | null {
  if (!isRecord(value)) return null;
  const id = str(value.id);
  const name = str(field(value.attributes, 'name'));
  return id && name ? { id, name } : null;
}

export interface ParsedList<T> {
  items: T[];
  /** Entries in `data` that could not be used. */
  invalid: number;
  pagination: ApiPagination | null;
}

export function parsePagination(value: unknown): ApiPagination | null {
  const pagination = field(field(value, 'meta'), 'pagination');
  if (!isRecord(pagination)) return null;
  const optional = (key: string) => num(pagination[key]) ?? undefined;
  return {
    current: num(pagination.current),
    records: num(pagination.records),
    first: optional('first'),
    prev: optional('prev'),
    next: optional('next'),
    last: optional('last'),
  };
}

function parseList<T>(body: unknown, parseItem: (value: unknown) => T | null, what: string): ParsedList<T> {
  const data = field(body, 'data');
  if (!Array.isArray(data)) throw new Error(`Unexpected ${what} response: "data" is not a list`);
  const items: T[] = [];
  let invalid = 0;
  for (const raw of data) {
    const item = parseItem(raw);
    if (item) items.push(item);
    else invalid += 1;
  }
  return { items, invalid, pagination: parsePagination(body) };
}

export const parseBreedList = (body: unknown): ParsedList<Breed> => parseList(body, parseBreed, 'breeds');
export const parseGroupList = (body: unknown): ParsedList<BreedGroup> => parseList(body, parseGroup, 'groups');

export function parseBreedDetail(body: unknown): Breed {
  const breed = parseBreed(field(body, 'data'));
  if (!breed) throw new Error('Unexpected breed response: no usable record');
  return breed;
}
