import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { SyncStatus } from '../types/domain';

export interface SyncState {
  status: SyncStatus;
  /** Last COMPLETE sync, persisted in SQLite (sync_meta). */
  lastSyncedAt: number | null;
  /** Error or "incomplete" text for the banner. */
  message: string | null;
  progress: { done: number; total: number } | null;
  /** null until the first connectivity report arrives. */
  online: boolean | null;
}

const initialState: SyncState = {
  status: 'idle',
  lastSyncedAt: null,
  message: null,
  progress: null,
  online: null,
};

const syncSlice = createSlice({
  name: 'sync',
  initialState,
  reducers: {
    metaRead(
      state,
      action: PayloadAction<{ status: SyncStatus; lastSyncedAt: number | null; message: string | null }>,
    ) {
      if (state.status !== 'syncing') {
        state.status = action.payload.status;
        state.message = action.payload.message;
      }
      state.lastSyncedAt = action.payload.lastSyncedAt;
    },
    syncStarted(state) {
      state.status = 'syncing';
      state.progress = null;
    },
    syncProgress(state, action: PayloadAction<{ done: number; total: number }>) {
      state.progress = action.payload;
    },
    syncFinished(
      state,
      action: PayloadAction<{ status: 'success' | 'partial'; finishedAt: number; message: string | null }>,
    ) {
      state.status = action.payload.status;
      state.message = action.payload.message;
      state.progress = null;
      if (action.payload.status === 'success') state.lastSyncedAt = action.payload.finishedAt;
    },
    syncFailed(state, action: PayloadAction<string>) {
      state.status = 'error';
      state.message = action.payload;
      state.progress = null;
    },
    connectivityChanged(state, action: PayloadAction<boolean>) {
      state.online = action.payload;
    },
  },
});

export const { metaRead, syncStarted, syncProgress, syncFinished, syncFailed, connectivityChanged } =
  syncSlice.actions;
export default syncSlice.reducer;
