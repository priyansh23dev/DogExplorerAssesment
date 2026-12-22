import type { Breed, BreedSummary, CoatFilter, NumRange, SizeClass } from '../types/domain';

/**
 * Size is not a field of the API. It is derived from the heaviest adult
 * weight the API gives (kilograms): the larger of the male and female maximum,
 * falling back to the minimum when no maximum is present.
 *
 *   small  up to 10 kg      medium  over 10 to 25 kg
 *   large  over 25 to 45 kg giant   over 45 kg
 *
 * A breed with no weight at all has no size (null) and matches no size filter.
 */
export const SIZE_LIMITS_KG = { small: 10, medium: 25, large: 45 } as const;

const top = (range: NumRange): number | null => range.max ?? range.min;

export function adultWeightKg(maleWeight: NumRange, femaleWeight: NumRange): number | null {
  const values = [top(maleWeight), top(femaleWeight)].filter(
    (value): value is number => value !== null && value > 0,
  );
  return values.length ? Math.max(...values) : null;
}

export function classifySize(maleWeight: NumRange, femaleWeight: NumRange): SizeClass | null {
  const weight = adultWeightKg(maleWeight, femaleWeight);
  if (weight === null) return null;
  if (weight <= SIZE_LIMITS_KG.small) return 'small';
  if (weight <= SIZE_LIMITS_KG.medium) return 'medium';
  if (weight <= SIZE_LIMITS_KG.large) return 'large';
  return 'giant';
}

/**
 * The coat filters a breed belongs to. Short / Medium / Long come from the
 * API's `coat.length`; Wire comes from `coat.type` ("wire"), so a wire-haired
 * breed with a short coat is found under both Short and Wire. Hairless breeds
 * (4 on 2026-12-22) and breeds with no coat data match none of the four.
 */
export function coatFilters(coatLength: string | null, coatType: string | null): CoatFilter[] {
  const result: CoatFilter[] = [];
  if (coatLength === 'short' || coatLength === 'medium' || coatLength === 'long') result.push(coatLength);
  if (coatType === 'wire') result.push('wire');
  return result;
}

/** Lower-case, strip accents and punctuation, collapse spaces. */
export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export const buildSearchText = (name: string, otherNames: string[]): string =>
  [name, ...otherNames].map(normalizeText).filter(Boolean).join(' | ');

export function toSummary(breed: Breed): BreedSummary {
  return {
    id: breed.id,
    name: breed.name,
    groupId: breed.groupId,
    thumbUrl: breed.images.find(image => image.thumb)?.thumb ?? null,
    size: classifySize(breed.maleWeight, breed.femaleWeight),
    coatLength: breed.coat.length,
    coatType: breed.coat.type,
    hypoallergenic: breed.hypoallergenic,
    goodWithChildren: breed.traits.goodWithChildren,
    goodWithDogs: breed.traits.goodWithDogs,
    goodWithStrangers: breed.traits.goodWithStrangers,
    searchText: buildSearchText(breed.name, breed.otherNames),
  };
}
