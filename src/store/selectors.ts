import { createSelector } from '@reduxjs/toolkit';
import { buildSections, countActiveFilters, filterBreeds, type FilterState } from '../utils/filters';
import type { RootState } from './index';

const selectItems = (state: RootState) => state.breeds.items;
export const selectGroups = (state: RootState) => state.breeds.groups;
const selectQuery = (state: RootState) => state.filters.query;

/** The filters without the query, kept referentially stable while only the query changes. */
export const selectFilters = createSelector(
  [
    (state: RootState) => state.filters.groupIds,
    (state: RootState) => state.filters.sizes,
    (state: RootState) => state.filters.coats,
    (state: RootState) => state.filters.hypoallergenic,
    (state: RootState) => state.filters.temperament,
  ],
  (groupIds, sizes, coats, hypoallergenic, temperament): FilterState => ({
    groupIds,
    sizes,
    coats,
    hypoallergenic,
    temperament,
  }),
);

export const selectActiveFilterCount = createSelector([selectFilters], countActiveFilters);

export const selectVisibleBreeds = createSelector([selectItems, selectQuery, selectFilters], filterBreeds);

/** Recomputed only when the list, the query or a filter changes. */
export const selectSections = createSelector([selectVisibleBreeds, selectGroups], buildSections);

export const selectVisibleCount = (state: RootState) => selectVisibleBreeds(state).length;
export const selectTotalCount = (state: RootState) => state.breeds.items.length;

export const selectGroupNameById = createSelector(
  [selectGroups],
  groups => new Map(groups.map(group => [group.id, group.name])),
);
