/**
 * getItemLayout for a SectionList whose rows and section headers have fixed
 * heights and which has no separators or footers. SectionList flattens each
 * section to: header, rows…, footer (zero height here).
 */
export function fixedSectionLayout(
  sectionSizes: number[],
  rowHeight: number,
  headerHeight: number,
): (index: number) => { length: number; offset: number; index: number } {
  // starts[s] = flat index of section s's header; offsets[s] = its pixel offset.
  const starts: number[] = [];
  const offsets: number[] = [];
  let flat = 0;
  let offset = 0;
  for (const size of sectionSizes) {
    starts.push(flat);
    offsets.push(offset);
    flat += size + 2;
    offset += headerHeight + size * rowHeight;
  }
  const totalItems = flat;
  const totalHeight = offset;

  return index => {
    if (index >= totalItems || sectionSizes.length === 0) return { length: 0, offset: totalHeight, index };
    let low = 0;
    let high = starts.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (starts[middle] <= index) low = middle;
      else high = middle - 1;
    }
    const within = index - starts[low];
    const size = sectionSizes[low];
    if (within === 0) return { length: headerHeight, offset: offsets[low], index };
    if (within <= size) {
      return { length: rowHeight, offset: offsets[low] + headerHeight + (within - 1) * rowHeight, index };
    }
    return { length: 0, offset: offsets[low] + headerHeight + size * rowHeight, index };
  };
}
