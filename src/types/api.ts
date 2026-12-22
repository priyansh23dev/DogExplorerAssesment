/**
 * Raw shapes returned by https://dogapi.dog/api/v2, written from the live
 * responses (checked 2026-12-22). Every nested value can be null: e.g. 104 of
 * the 283 breeds have no origin era and one breed has no traits at all.
 * Nothing here is trusted until it has gone through src/api/parsers.ts.
 */
export interface ApiRange {
  min: number | null;
  max: number | null;
}

export interface ApiImageAttribution {
  author: string | null;
  license: string | null;
  license_url: string | null;
  source: string | null;
  source_url: string | null;
}

export interface ApiBreedImage {
  id: string;
  url: string | null;
  thumb: string | null;
  medium: string | null;
  large: string | null;
  attribution: ApiImageAttribution | null;
}

export interface ApiBreedAttributes {
  name: string;
  description: string | null;
  life: ApiRange | null;
  male_weight: ApiRange | null;
  female_weight: ApiRange | null;
  male_height: ApiRange | null;
  female_height: ApiRange | null;
  hypoallergenic: boolean | null;
  origin: { era: string | null; region: string | null; country: string | null } | null;
  coat: { type: string | null; length: string | null; colors: string[] | null } | null;
  traits: {
    energy: number | null;
    barking: number | null;
    drooling: number | null;
    grooming: number | null;
    shedding: number | null;
    trainability: number | null;
    good_with_dogs: number | null;
    exercise_minutes: number | null;
    apartment_friendly: number | null;
    good_with_children: number | null;
    good_with_strangers: number | null;
    temperament: string[] | null;
  } | null;
  other_names: string[] | null;
  recognized_by: string[] | null;
  sources: { url: string | null; title: string | null }[] | null;
  images: ApiBreedImage[] | null;
}

export interface ApiBreedResource {
  id: string;
  type: 'breed';
  attributes: ApiBreedAttributes;
  relationships?: { group?: { data: { id: string; type: 'group' } | null } };
}

export interface ApiGroupResource {
  id: string;
  type: 'group';
  attributes: { name: string };
  relationships?: { breeds?: { data: { id: string; type: 'breed' }[] } };
}

export interface ApiPagination {
  current: number | null;
  first?: number;
  prev?: number;
  next?: number;
  last?: number;
  records: number | null;
}

export interface ApiListResponse<T> {
  data: T[];
  meta?: { pagination?: ApiPagination };
  links?: Record<string, string>;
}
