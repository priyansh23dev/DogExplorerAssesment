import { fixedSectionLayout } from '../utils/sectionLayout';

describe('section list layout', () => {
  const layout = fixedSectionLayout([2, 3], 80, 40);

  it('places headers, rows and footers of each section', () => {
    expect(layout(0)).toEqual({ length: 40, offset: 0, index: 0 }); // header 1
    expect(layout(1)).toEqual({ length: 80, offset: 40, index: 1 });
    expect(layout(2)).toEqual({ length: 80, offset: 120, index: 2 });
    expect(layout(3)).toEqual({ length: 0, offset: 200, index: 3 }); // footer 1
    expect(layout(4)).toEqual({ length: 40, offset: 200, index: 4 }); // header 2
    expect(layout(5)).toEqual({ length: 80, offset: 240, index: 5 });
    expect(layout(7)).toEqual({ length: 80, offset: 400, index: 7 });
    expect(layout(8)).toEqual({ length: 0, offset: 480, index: 8 }); // footer 2
  });

  it('is safe past the end and for an empty list', () => {
    expect(layout(99)).toEqual({ length: 0, offset: 480, index: 99 });
    expect(fixedSectionLayout([], 80, 40)(0)).toEqual({ length: 0, offset: 0, index: 0 });
  });
});
