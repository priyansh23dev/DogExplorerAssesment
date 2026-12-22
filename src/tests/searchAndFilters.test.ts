import type { BreedSummary } from '../types/domain';
import { describeSyncError } from '../utils/format';
import { classifySize, coatFilters, normalizeText, toSummary } from '../utils/classify';
import {
  buildSections, countActiveFilters, EMPTY_FILTERS, filterBreeds, shortGroupName, type FilterState,
} from '../utils/filters';
import { breed, GROUPS } from './helpers/factories';

const range = (min: number | null, max: number | null) => ({ min, max });
const none = range(null, null);

describe('size classification', () => {
  it.each([
    [6, 'small'],
    [10, 'small'],
    [10.5, 'medium'],
    [25, 'medium'],
    [26, 'large'],
    [45, 'large'],
    [46, 'giant'],
    [113, 'giant'],
  ])('a breed weighing up to %s kg is %s', (weight, expected) => {
    expect(classifySize(range(1, weight), none)).toBe(expected);
  });

  it('uses the heavier of male and female', () => {
    expect(classifySize(range(20, 24), range(22, 27))).toBe('large');
  });

  it('falls back to the minimum when there is no maximum', () => {
    expect(classifySize(range(8, null), none)).toBe('small');
  });

  it('has no size when the API gives no weight', () => {
    expect(classifySize(none, none)).toBeNull();
    expect(classifySize(range(0, 0), none)).toBeNull();
  });
});

describe('coat classification', () => {
  it('reads length from coat.length and wire from coat.type', () => {
    expect(coatFilters('short', 'smooth')).toEqual(['short']);
    expect(coatFilters('short', 'wire')).toEqual(['short', 'wire']);
    expect(coatFilters('long', 'double')).toEqual(['long']);
    expect(coatFilters('hairless', 'hairless')).toEqual([]);
    expect(coatFilters(null, null)).toEqual([]);
  });
});

const summaries: BreedSummary[] = [
  toSummary(breed(1, { name: 'Affenpinscher', otherNames: ['Monkey Terrier', 'Affen'], groupId: 'group-2',
    maleWeight: range(4, 6), femaleWeight: range(4, 6), hypoallergenic: true,
    coat: { type: 'wire', length: 'short', colors: [] },
    traits: { ...breed(1).traits, goodWithChildren: 3, goodWithDogs: 3, goodWithStrangers: 2 } })),
  toSummary(breed(2, { name: 'Border Collie', otherNames: ['Scottish Sheepdog'], groupId: 'group-1',
    maleWeight: range(14, 20), femaleWeight: range(12, 19), hypoallergenic: false,
    coat: { type: 'double', length: 'medium', colors: [] },
    traits: { ...breed(2).traits, goodWithChildren: 4, goodWithDogs: 4, goodWithStrangers: 3 } })),
  toSummary(breed(3, { name: 'Löwchen', otherNames: ['Little Lion Dog'], groupId: 'group-2',
    maleWeight: range(4, 8), femaleWeight: range(4, 8), hypoallergenic: true,
    coat: { type: 'long', length: 'long', colors: [] },
    traits: { ...breed(3).traits, goodWithChildren: 5, goodWithDogs: 5, goodWithStrangers: 4 } })),
  toSummary(breed(4, { name: 'Great Dane', otherNames: ['German Mastiff'], groupId: null,
    maleWeight: range(54, 90), femaleWeight: range(45, 59), hypoallergenic: false,
    coat: { type: 'smooth', length: 'short', colors: [] },
    traits: { ...breed(4).traits, goodWithChildren: 4, goodWithDogs: 3, goodWithStrangers: 4 } })),
  toSummary(breed(5, { name: 'Mystery Dog', otherNames: [], groupId: 'group-1',
    maleWeight: none, femaleWeight: none, hypoallergenic: null,
    coat: { type: null, length: null, colors: [] },
    traits: { ...breed(5).traits, goodWithChildren: null, goodWithDogs: null, goodWithStrangers: null } })),
];
const names = (list: BreedSummary[]) => list.map(item => item.name);
const search = (query: string) => names(filterBreeds(summaries, query, EMPTY_FILTERS));

describe('breed search', () => {
  it('returns everything for an empty query', () => {
    expect(filterBreeds(summaries, '   ', EMPTY_FILTERS)).toBe(summaries);
  });

  it('matches the breed name, in any case, on part of a word', () => {
    expect(search('COLLIE')).toEqual(['Border Collie']);
    expect(search('dan')).toEqual(['Great Dane']);
  });

  it('matches other_names', () => {
    expect(search('monkey')).toEqual(['Affenpinscher']);
    expect(search('lion dog')).toEqual(['Löwchen']);
    expect(search('mastiff')).toEqual(['Great Dane']);
  });

  it('ignores accents and punctuation', () => {
    expect(search('lowchen')).toEqual(['Löwchen']);
    expect(normalizeText('  St. Bernard–Dog ')).toBe('st bernard dog');
  });

  it('needs every word to match', () => {
    expect(search('great collie')).toEqual([]);
    expect(search('zzz')).toEqual([]);
  });
});

describe('combined filters', () => {
  const apply = (changes: Partial<FilterState>, query = '') =>
    names(filterBreeds(summaries, query, { ...EMPTY_FILTERS, ...changes }));

  it('treats choices inside one filter as alternatives', () => {
    expect(apply({ sizes: ['small', 'giant'] })).toEqual(['Affenpinscher', 'Löwchen', 'Great Dane']);
    expect(apply({ groupIds: ['group-1', 'group-2'] })).toHaveLength(4);
  });

  it('requires every different filter to hold', () => {
    expect(apply({ sizes: ['small'], coats: ['long'] })).toEqual(['Löwchen']);
    expect(apply({ groupIds: ['group-2'], hypoallergenic: ['yes'], coats: ['wire'] })).toEqual(['Affenpinscher']);
    expect(apply({ sizes: ['giant'], hypoallergenic: ['yes'] })).toEqual([]);
  });

  it('finds wire coats through coat.type', () => {
    expect(apply({ coats: ['wire'] })).toEqual(['Affenpinscher']);
    expect(apply({ coats: ['short'] })).toEqual(['Affenpinscher', 'Great Dane']);
  });

  it('filters hypoallergenic yes, no and both', () => {
    expect(apply({ hypoallergenic: ['yes'] })).toEqual(['Affenpinscher', 'Löwchen']);
    expect(apply({ hypoallergenic: ['no'] })).toEqual(['Border Collie', 'Great Dane']);
    expect(apply({ hypoallergenic: ['yes', 'no'] })).toHaveLength(4);
  });

  it('applies each temperament threshold (4 or more out of 5)', () => {
    expect(apply({ temperament: ['goodWithChildren'] })).toEqual(['Border Collie', 'Löwchen', 'Great Dane']);
    expect(apply({ temperament: ['goodWithChildren', 'goodWithDogs'] })).toEqual(['Border Collie', 'Löwchen']);
    expect(apply({ temperament: ['goodWithChildren', 'goodWithDogs', 'goodWithStrangers'] })).toEqual(['Löwchen']);
  });

  it('never matches a breed whose value is missing', () => {
    const everyChoice: Partial<FilterState>[] = [
      { sizes: ['small', 'medium', 'large', 'giant'] },
      { coats: ['short', 'medium', 'long', 'wire'] },
      { hypoallergenic: ['yes', 'no'] },
      { temperament: ['goodWithDogs'] },
    ];
    everyChoice.forEach(changes => expect(apply(changes)).not.toContain('Mystery Dog'));
  });

  it('works together with search', () => {
    expect(apply({ hypoallergenic: ['yes'] }, 'lion')).toEqual(['Löwchen']);
    expect(apply({ hypoallergenic: ['no'] }, 'lion')).toEqual([]);
  });

  it('counts active filters', () => {
    expect(countActiveFilters(EMPTY_FILTERS)).toBe(0);
    expect(countActiveFilters({ ...EMPTY_FILTERS, sizes: ['small', 'giant'], temperament: ['goodWithDogs'] })).toBe(3);
  });
});

describe('grouped sections', () => {
  it('buckets by group, names in order, ungrouped last', () => {
    const sections = buildSections(summaries, GROUPS);
    expect(sections.map(section => [section.title, section.data.length])).toEqual([
      ['Herding', 2],
      ['Toy', 2],
      ['Other breeds', 1],
    ]);
    expect(shortGroupName('Miscellaneous Class')).toBe('Miscellaneous');
    expect(shortGroupName('Foundation Stock Service')).toBe('Foundation Stock Service');
  });
});

describe('sync error wording', () => {
  it.each([
    ['Network request failed', "Couldn't reach the Dog API"],
    ['The request timed out', 'took too long'],
    ['Request failed with status 429', 'too many requests'],
    ['Request failed with status 503', 'having problems right now (error 503)'],
    ['Request failed with status 404', 'refused the request (error 404)'],
    ['Unexpected breeds response: "data" is not a list', "couldn't read"],
    ['disk I/O error', 'disk I/O error'],
  ])('%s', (raw, expected) => {
    expect(describeSyncError(raw)).toContain(expected);
  });

  it('has a fallback when there is no message', () => {
    expect(describeSyncError(null)).toBe('Something went wrong while syncing.');
  });
});
