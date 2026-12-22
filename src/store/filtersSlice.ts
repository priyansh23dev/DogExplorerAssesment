import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { CoatFilter, SizeClass, TemperamentFilter } from '../types/domain';
import { EMPTY_FILTERS, type FilterState, type HypoFilter } from '../utils/filters';

export interface FiltersSliceState extends FilterState {
  /** The debounced search text. */
  query: string;
}

const initialState: FiltersSliceState = { ...EMPTY_FILTERS, query: '' };

function toggle<T>(list: T[], value: T): void {
  const index = list.indexOf(value);
  if (index >= 0) list.splice(index, 1);
  else list.push(value);
}

const filtersSlice = createSlice({
  name: 'filters',
  initialState,
  reducers: {
    queryChanged(state, action: PayloadAction<string>) {
      state.query = action.payload;
    },
    groupToggled(state, action: PayloadAction<string>) {
      toggle(state.groupIds, action.payload);
    },
    sizeToggled(state, action: PayloadAction<SizeClass>) {
      toggle(state.sizes, action.payload);
    },
    coatToggled(state, action: PayloadAction<CoatFilter>) {
      toggle(state.coats, action.payload);
    },
    hypoToggled(state, action: PayloadAction<HypoFilter>) {
      toggle(state.hypoallergenic, action.payload);
    },
    temperamentToggled(state, action: PayloadAction<TemperamentFilter>) {
      toggle(state.temperament, action.payload);
    },
    /** Clears every filter; the search text is left alone. */
    filtersReset(state) {
      Object.assign(state, EMPTY_FILTERS);
    },
  },
});

export const {
  queryChanged,
  groupToggled,
  sizeToggled,
  coatToggled,
  hypoToggled,
  temperamentToggled,
  filtersReset,
} = filtersSlice.actions;
export default filtersSlice.reducer;
