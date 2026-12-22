import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { BreedGroup, BreedSummary } from '../types/domain';

export interface BreedsState {
  /** Name order, straight from SQLite. */
  items: BreedSummary[];
  groups: BreedGroup[];
  /** False until the first read of the local database has finished. */
  cacheLoaded: boolean;
  /** Set when the local database itself cannot be opened or read. */
  cacheError: string | null;
}

const initialState: BreedsState = { items: [], groups: [], cacheLoaded: false, cacheError: null };

const breedsSlice = createSlice({
  name: 'breeds',
  initialState,
  reducers: {
    cacheRead(state, action: PayloadAction<{ items: BreedSummary[]; groups: BreedGroup[] }>) {
      state.items = action.payload.items;
      state.groups = action.payload.groups;
      state.cacheLoaded = true;
      state.cacheError = null;
    },
    cacheFailed(state, action: PayloadAction<string>) {
      state.cacheLoaded = true;
      state.cacheError = action.payload;
    },
  },
});

export const { cacheRead, cacheFailed } = breedsSlice.actions;
export default breedsSlice.reducer;
