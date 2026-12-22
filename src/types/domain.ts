/** App-side model. Everything optional in the API is an explicit null here. */
export interface NumRange {
  min: number | null;
  max: number | null;
}

export interface ImageAttribution {
  author: string | null;
  license: string | null;
  licenseUrl: string | null;
  source: string | null;
  sourceUrl: string | null;
}

export interface BreedImage {
  id: string;
  /** Original upload. */
  url: string | null;
  thumb: string | null;
  medium: string | null;
  large: string | null;
  attribution: ImageAttribution;
}

/** The ten 1–5 scores, in display order. */
export const SCORE_TRAITS = [
  'energy',
  'trainability',
  'goodWithChildren',
  'goodWithDogs',
  'goodWithStrangers',
  'apartmentFriendly',
  'barking',
  'shedding',
  'grooming',
  'drooling',
] as const;
export type ScoreTrait = (typeof SCORE_TRAITS)[number];

export type BreedTraits = Record<ScoreTrait, number | null> & {
  exerciseMinutes: number | null;
  temperament: string[];
};

export interface BreedSourceLink {
  url: string;
  title: string | null;
}

export interface Breed {
  id: string;
  name: string;
  description: string | null;
  groupId: string | null;
  hypoallergenic: boolean | null;
  life: NumRange;
  maleWeight: NumRange;
  femaleWeight: NumRange;
  maleHeight: NumRange;
  femaleHeight: NumRange;
  origin: { era: string | null; region: string | null; country: string | null };
  coat: { type: string | null; length: string | null; colors: string[] };
  traits: BreedTraits;
  otherNames: string[];
  recognizedBy: string[];
  sources: BreedSourceLink[];
  images: BreedImage[];
}

export interface BreedGroup {
  id: string;
  name: string;
}

export const SIZE_CLASSES = ['small', 'medium', 'large', 'giant'] as const;
export type SizeClass = (typeof SIZE_CLASSES)[number];

export const COAT_FILTERS = ['short', 'medium', 'long', 'wire'] as const;
export type CoatFilter = (typeof COAT_FILTERS)[number];

export const TEMPERAMENT_FILTERS = [
  'goodWithChildren',
  'goodWithDogs',
  'goodWithStrangers',
] as const;
export type TemperamentFilter = (typeof TEMPERAMENT_FILTERS)[number];

/**
 * What a list row and the filters need, and nothing else. The Redux store
 * holds 283 of these (about 0.4 KB each) instead of 283 full records (about
 * 6.8 KB each with ~8 images of attribution).
 */
export interface BreedSummary {
  id: string;
  name: string;
  groupId: string | null;
  thumbUrl: string | null;
  size: SizeClass | null;
  coatLength: string | null;
  coatType: string | null;
  hypoallergenic: boolean | null;
  goodWithChildren: number | null;
  goodWithDogs: number | null;
  goodWithStrangers: number | null;
  /** Lower-cased, accent-free name + other names, built once at save time. */
  searchText: string;
}

export type SyncStatus = 'idle' | 'syncing' | 'success' | 'partial' | 'error';
