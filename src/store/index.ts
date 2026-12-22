import { combineReducers, configureStore } from '@reduxjs/toolkit';
import breeds from './breedsSlice';
import filters from './filtersSlice';
import sync from './syncSlice';

export const rootReducer = combineReducers({ breeds, filters, sync });

export const createAppStore = () =>
  configureStore({
    reducer: rootReducer,
    // The checks walk all 283 summaries on every action in development; the
    // state is plain data written only by these reducers.
    middleware: getDefault => getDefault({ serializableCheck: false, immutableCheck: false }),
  });

export const store = createAppStore();

export type AppStore = ReturnType<typeof createAppStore>;
export type RootState = ReturnType<typeof rootReducer>;
export type AppDispatch = AppStore['dispatch'];
