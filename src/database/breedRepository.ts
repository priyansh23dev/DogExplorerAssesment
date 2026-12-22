import type {
  Breed,
  BreedGroup,
  BreedImage,
  BreedSourceLink,
  BreedSummary,
  SizeClass,
} from '../types/domain';
import { SIZE_CLASSES } from '../types/domain';
import { toSummary } from '../utils/classify';
import type { SqlDatabase, SqlRow, SqlStatement, SqlValue } from './types';

const text = (value: unknown): string | null => (typeof value === 'string' ? value : null);
const number = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;
const flag = (value: unknown): boolean | null => (value === 1 ? true : value === 0 ? false : null);

function stringList(value: unknown): string[] {
  if (typeof value !== 'string') return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

function sourceList(value: unknown): BreedSourceLink[] {
  if (typeof value !== 'string') return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    const links: BreedSourceLink[] = [];
    for (const item of parsed) {
      if (typeof item === 'object' && item !== null) {
        const { url, title } = item as { url?: unknown; title?: unknown };
        if (typeof url === 'string') links.push({ url, title: typeof title === 'string' ? title : null });
      }
    }
    return links;
  } catch {
    return [];
  }
}

const isSize = (value: unknown): value is SizeClass =>
  typeof value === 'string' && (SIZE_CLASSES as readonly string[]).includes(value);

const BREED_COLUMNS = [
  'id', 'name', 'group_id', 'description', 'hypoallergenic',
  'life_min', 'life_max',
  'male_weight_min', 'male_weight_max', 'female_weight_min', 'female_weight_max',
  'male_height_min', 'male_height_max', 'female_height_min', 'female_height_max',
  'origin_era', 'origin_region', 'origin_country',
  'coat_type', 'coat_length', 'coat_colors',
  'energy', 'trainability', 'good_with_children', 'good_with_dogs', 'good_with_strangers',
  'apartment_friendly', 'barking', 'shedding', 'grooming', 'drooling', 'exercise_minutes',
  'temperament', 'other_names', 'recognized_by', 'sources',
  'size_class', 'thumb_url', 'search_text', 'updated_at',
] as const;

const UPSERT_BREED = `INSERT INTO breeds (${BREED_COLUMNS.join(', ')})
  VALUES (${BREED_COLUMNS.map(() => '?').join(', ')})
  ON CONFLICT (id) DO UPDATE SET ${BREED_COLUMNS.filter(column => column !== 'id')
    .map(column => `${column} = excluded.${column}`)
    .join(', ')}`;

const INSERT_IMAGE = `INSERT OR REPLACE INTO breed_images
  (id, breed_id, position, url, thumb, medium, large, author, license, license_url, source, source_url)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

function breedParams(breed: Breed, now: number): SqlValue[] {
  const summary = toSummary(breed);
  const { traits } = breed;
  return [
    breed.id, breed.name, breed.groupId, breed.description,
    breed.hypoallergenic === null ? null : breed.hypoallergenic ? 1 : 0,
    breed.life.min, breed.life.max,
    breed.maleWeight.min, breed.maleWeight.max, breed.femaleWeight.min, breed.femaleWeight.max,
    breed.maleHeight.min, breed.maleHeight.max, breed.femaleHeight.min, breed.femaleHeight.max,
    breed.origin.era, breed.origin.region, breed.origin.country,
    breed.coat.type, breed.coat.length, JSON.stringify(breed.coat.colors),
    traits.energy, traits.trainability, traits.goodWithChildren, traits.goodWithDogs,
    traits.goodWithStrangers, traits.apartmentFriendly, traits.barking, traits.shedding,
    traits.grooming, traits.drooling, traits.exerciseMinutes,
    JSON.stringify(traits.temperament), JSON.stringify(breed.otherNames),
    JSON.stringify(breed.recognizedBy), JSON.stringify(breed.sources),
    summary.size, summary.thumbUrl, summary.searchText, now,
  ];
}

/** The statements that save one breed and its images (replacing the images it had). */
export function breedStatements(breed: Breed, now: number): SqlStatement[] {
  const statements: SqlStatement[] = [
    [UPSERT_BREED, breedParams(breed, now)],
    ['DELETE FROM breed_images WHERE breed_id = ?', [breed.id]],
  ];
  breed.images.forEach((image, position) => {
    const a = image.attribution;
    statements.push([
      INSERT_IMAGE,
      [image.id, breed.id, position, image.url, image.thumb, image.medium, image.large,
        a.author, a.license, a.licenseUrl, a.source, a.sourceUrl],
    ]);
  });
  return statements;
}

export const groupStatements = (groups: BreedGroup[]): SqlStatement[] =>
  groups.map(group => [
    'INSERT INTO breed_groups (id, name) VALUES (?, ?) ON CONFLICT (id) DO UPDATE SET name = excluded.name',
    [group.id, group.name],
  ]);

export async function saveBreed(db: SqlDatabase, breed: Breed, now: number = Date.now()): Promise<void> {
  await db.batch(breedStatements(breed, now));
}

const SUMMARY_SQL = `SELECT id, name, group_id, thumb_url, size_class, coat_length, coat_type, hypoallergenic,
    good_with_children, good_with_dogs, good_with_strangers, search_text
  FROM breeds ORDER BY name COLLATE NOCASE`;

/** The whole list in one indexed query over 12 small columns; no description, no images. */
export async function loadSummaries(db: SqlDatabase): Promise<BreedSummary[]> {
  const rows = await db.query(SUMMARY_SQL);
  return rows.map(row => ({
    id: String(row.id),
    name: String(row.name),
    groupId: text(row.group_id),
    thumbUrl: text(row.thumb_url),
    size: isSize(row.size_class) ? row.size_class : null,
    coatLength: text(row.coat_length),
    coatType: text(row.coat_type),
    hypoallergenic: flag(row.hypoallergenic),
    goodWithChildren: number(row.good_with_children),
    goodWithDogs: number(row.good_with_dogs),
    goodWithStrangers: number(row.good_with_strangers),
    searchText: text(row.search_text) ?? '',
  }));
}

export async function loadGroups(db: SqlDatabase): Promise<BreedGroup[]> {
  const rows = await db.query('SELECT id, name FROM breed_groups ORDER BY name COLLATE NOCASE');
  return rows.map(row => ({ id: String(row.id), name: String(row.name) }));
}

export async function countBreeds(db: SqlDatabase): Promise<number> {
  const rows = await db.query('SELECT COUNT(*) AS total FROM breeds');
  return Number(rows[0]?.total ?? 0);
}

const imageFromRow = (row: SqlRow): BreedImage => ({
  id: String(row.id),
  url: text(row.url),
  thumb: text(row.thumb),
  medium: text(row.medium),
  large: text(row.large),
  attribution: {
    author: text(row.author),
    license: text(row.license),
    licenseUrl: text(row.license_url),
    source: text(row.source),
    sourceUrl: text(row.source_url),
  },
});

/** One full record with its images, read when a detail screen opens. */
export async function loadBreed(db: SqlDatabase, id: string): Promise<Breed | null> {
  const rows = await db.query('SELECT * FROM breeds WHERE id = ?', [id]);
  const row = rows[0];
  if (!row) return null;
  const images = await db.query('SELECT * FROM breed_images WHERE breed_id = ? ORDER BY position', [id]);
  const range = (prefix: string) => ({ min: number(row[`${prefix}_min`]), max: number(row[`${prefix}_max`]) });
  return {
    id: String(row.id),
    name: String(row.name),
    description: text(row.description),
    groupId: text(row.group_id),
    hypoallergenic: flag(row.hypoallergenic),
    life: range('life'),
    maleWeight: range('male_weight'),
    femaleWeight: range('female_weight'),
    maleHeight: range('male_height'),
    femaleHeight: range('female_height'),
    origin: { era: text(row.origin_era), region: text(row.origin_region), country: text(row.origin_country) },
    coat: { type: text(row.coat_type), length: text(row.coat_length), colors: stringList(row.coat_colors) },
    traits: {
      energy: number(row.energy),
      trainability: number(row.trainability),
      goodWithChildren: number(row.good_with_children),
      goodWithDogs: number(row.good_with_dogs),
      goodWithStrangers: number(row.good_with_strangers),
      apartmentFriendly: number(row.apartment_friendly),
      barking: number(row.barking),
      shedding: number(row.shedding),
      grooming: number(row.grooming),
      drooling: number(row.drooling),
      exerciseMinutes: number(row.exercise_minutes),
      temperament: stringList(row.temperament),
    },
    otherNames: stringList(row.other_names),
    recognizedBy: stringList(row.recognized_by),
    sources: sourceList(row.sources),
    images: images.map(imageFromRow),
  };
}
