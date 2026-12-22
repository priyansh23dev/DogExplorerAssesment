import { parseBreed, parseBreedDetail, parseBreedList, parseGroupList, parseImage } from '../api/parsers';
import page1 from './fixtures/breedsPage1.sample.json';
import groupsFixture from './fixtures/groups.json';
import { rawBreed } from './helpers/factories';

describe('API response parsing', () => {
  it('parses a real page of the live API', () => {
    const parsed = parseBreedList(page1);
    expect(parsed.invalid).toBe(0);
    expect(parsed.items.map(item => item.name)).toEqual(['Affenpinscher', 'Afghan Hound', 'Airedale Terrier']);
    expect(parsed.pagination).toMatchObject({ current: 1, next: 2, last: 6, records: 283 });

    const affenpinscher = parsed.items[0];
    expect(affenpinscher).toMatchObject({
      id: '036feed0-da8a-42c9-ab9a-57449b530b13',
      groupId: 'f56dc4b1-ba1a-4454-8ce2-bd5d41404a0c',
      hypoallergenic: true,
      life: { min: 14, max: 16 },
      maleWeight: { min: 4, max: 6 },
      origin: { era: '17th century', region: 'Central Europe', country: 'Germany' },
      coat: { type: 'wire', length: 'short' },
    });
    expect(affenpinscher.traits).toMatchObject({
      energy: 3, barking: 3, drooling: 1, grooming: 3, shedding: 2, trainability: 3,
      goodWithDogs: 3, exerciseMinutes: 30, apartmentFriendly: 5, goodWithChildren: 3, goodWithStrangers: 2,
    });
    expect(affenpinscher.traits.temperament).toContain('curious');
    expect(affenpinscher.otherNames).toEqual(['Monkey Terrier', 'Affen', 'Diablotin Moustachu']);
    expect(affenpinscher.recognizedBy).toContain('AKC');
  });

  it('keeps every attribution field of an image', () => {
    const image = parseBreedList(page1).items[0].images[0];
    expect(image).toEqual({
      id: '1861dc37-a00b-4e34-b9b8-8c03b6e58b61',
      url: 'https://images.dogapi.dog/01v98q4ttqulz609aw8r5h8i1g44',
      thumb: 'https://images.dogapi.dog/zpwegcab6hzq09q0eyl8oxf66lve',
      medium: 'https://images.dogapi.dog/f57sae5b2xqi6pxdq6r8tw1h4c8t',
      large: 'https://images.dogapi.dog/21mg55zlym6nq3o6cm56v0itkdad',
      attribution: {
        author: 'Futurebreak',
        license: 'CC0',
        licenseUrl: 'http://creativecommons.org/publicdomain/zero/1.0/deed.en',
        source: 'wikimedia_commons',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:Affenpinscher_breed.jpg',
      },
    });
  });

  it('parses the real groups response', () => {
    const parsed = parseGroupList(groupsFixture);
    expect(parsed.items).toHaveLength(9);
    expect(parsed.items.map(group => group.name)).toContain('Foundation Stock Service');
  });

  it('turns null, missing and wrongly typed fields into null or empty lists', () => {
    const breed = parseBreed(
      rawBreed(1, {
        description: null,
        life: null,
        male_weight: { min: 'heavy', max: null },
        male_height: undefined,
        hypoallergenic: 'yes',
        origin: { era: null, region: '', country: 12 },
        coat: null,
        traits: null,
        other_names: null,
        recognized_by: ['AKC', 7, null],
        sources: [{ url: null, title: 'no link' }, { url: 'https://x.test', title: null }],
        images: null,
      }),
    );
    expect(breed).not.toBeNull();
    expect(breed).toMatchObject({
      description: null,
      life: { min: null, max: null },
      maleWeight: { min: null, max: null },
      maleHeight: { min: null, max: null },
      hypoallergenic: null,
      origin: { era: null, region: null, country: null },
      coat: { type: null, length: null, colors: [] },
      otherNames: [],
      recognizedBy: ['AKC'],
      sources: [{ url: 'https://x.test', title: null }],
      images: [],
    });
    expect(breed?.traits).toMatchObject({ energy: null, exerciseMinutes: null, temperament: [] });
  });

  it('drops records without an id or a name and counts them', () => {
    const parsed = parseBreedList({
      data: [rawBreed(1), { id: 'x', type: 'breed', attributes: {} }, null, 'text', { attributes: { name: 'No id' } }],
    });
    expect(parsed.items).toHaveLength(1);
    expect(parsed.invalid).toBe(4);
    expect(parsed.pagination).toBeNull();
  });

  it('drops an image that has no address and tolerates a missing attribution', () => {
    expect(parseImage({ id: 'a', url: null, thumb: null, medium: null, large: null })).toBeNull();
    expect(parseImage({ id: 'a', thumb: 'https://t.test/1' })?.attribution).toEqual({
      author: null, license: null, licenseUrl: null, source: null, sourceUrl: null,
    });
  });

  it('rejects a body that is not a list response', () => {
    expect(() => parseBreedList({ error: 'nope' })).toThrow('"data" is not a list');
    expect(() => parseBreedList(null)).toThrow();
    expect(() => parseBreedDetail({ data: null })).toThrow('no usable record');
  });

  it('parses a single-breed response', () => {
    expect(parseBreedDetail({ data: rawBreed(7) }).id).toBe('breed-7');
  });
});
