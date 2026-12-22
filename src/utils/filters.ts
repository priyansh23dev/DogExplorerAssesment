import type {
  BreedGroup,
  BreedSummary,
  CoatFilter,
  SizeClass,
  TemperamentFilter,
} from '../types/domain';
import { coatFilters, normalizeText } from './classify';

export type HypoFilter = 'yes' | 'no';

export interface FilterState {
  groupIds: string[];
  sizes: SizeClass[];
  coats: CoatFilter[];
  hypoallergenic: HypoFilter[];
  temperament: TemperamentFilter[];
}

export const EMPTY_FILTERS: FilterState = {
  groupIds: [],
  sizes: [],
  coats: [],
  hypoallergenic: [],
  temperament: [],
};

/** A temperament filter keeps breeds scoring this or more out of 5. */
export const TEMPERAMENT_THRESHOLD = 4;

export const countActiveFilters = (filters: FilterState): number =>
  filters.groupIds.length +
  filters.sizes.length +
  filters.coats.length +
  filters.hypoallergenic.length +
  filters.temperament.length;

/**
 * Search and filters together. Inside one filter the choices are alternatives
 * (Small OR Medium); different filters all have to hold (size AND coat AND …).
 * Each temperament choice is its own requirement. A missing value never
 * matches a filter that asks about it. Every word of the search has to appear
 * in the name or the other names.
 */
export function filterBreeds(breeds: BreedSummary[], query: string, filters: FilterState): BreedSummary[] {
  const words = normalizeText(query).split(' ').filter(Boolean);
  const groupIds = new Set(filters.groupIds);
  const sizes = new Set<string>(filters.sizes);
  const coats = new Set<string>(filters.coats);
  const hypo = new Set(filters.hypoallergenic);
  const anyFilter = countActiveFilters(filters) > 0;
  if (!words.length && !anyFilter) return breeds;

  return breeds.filter(breed => {
    if (words.length && !words.every(word => breed.searchText.includes(word))) return false;
    if (groupIds.size && !(breed.groupId !== null && groupIds.has(breed.groupId))) return false;
    if (sizes.size && !(breed.size !== null && sizes.has(breed.size))) return false;
    if (coats.size && !coatFilters(breed.coatLength, breed.coatType).some(coat => coats.has(coat))) return false;
    if (hypo.size) {
      if (breed.hypoallergenic === null) return false;
      if (!hypo.has(breed.hypoallergenic ? 'yes' : 'no')) return false;
    }
    for (const trait of filters.temperament) {
      const score = breed[trait];
      if (score === null || score < TEMPERAMENT_THRESHOLD) return false;
    }
    return true;
  });
}

/** "Herding Group" → "Herding", "Miscellaneous Class" → "Miscellaneous". */
export const shortGroupName = (name: string): string => name.replace(/\s+(Group|Class)$/i, '');

export interface BreedSection {
  key: string;
  title: string;
  data: BreedSummary[];
}

export const UNGROUPED_KEY = 'ungrouped';

/** Breeds (already in name order) bucketed by group; groups in name order, ungrouped last. */
export function buildSections(breeds: BreedSummary[], groups: BreedGroup[]): BreedSection[] {
  const names = new Map(groups.map(group => [group.id, shortGroupName(group.name)]));
  const buckets = new Map<string, BreedSummary[]>();
  for (const breed of breeds) {
    const key = breed.groupId !== null && names.has(breed.groupId) ? breed.groupId : UNGROUPED_KEY;
    const bucket = buckets.get(key);
    if (bucket) bucket.push(breed);
    else buckets.set(key, [breed]);
  }
  return [...buckets.entries()]
    .map(([key, data]) => ({ key, title: names.get(key) ?? 'Other breeds', data }))
    .sort((a, b) => {
      if (a.key === UNGROUPED_KEY) return 1;
      if (b.key === UNGROUPED_KEY) return -1;
      return a.title.localeCompare(b.title);
    });
}
