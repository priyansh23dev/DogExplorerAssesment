import { useCallback, useEffect, useState } from 'react';
import { fetchBreedById } from '../api/dogApi';
import { loadBreed, saveBreed } from '../database/breedRepository';
import { getDatabase } from '../database/opSqlite';
import { useAppSelector } from '../store/hooks';
import type { Breed } from '../types/domain';
import { errorMessage } from '../utils/format';

interface DetailState {
  breed: Breed | null;
  loading: boolean;
  error: string | null;
}

/**
 * The full record for one breed. It is read from SQLite, so it works offline;
 * GET /breeds/{id} is used only when the record is not stored (and then it is
 * stored). The record is re-read after each completed sync.
 */
export function useBreedDetail(breedId: string): DetailState & { retry: () => void } {
  const [state, setState] = useState<DetailState>({ breed: null, loading: true, error: null });
  const [attempt, setAttempt] = useState(0);
  const lastSyncedAt = useAppSelector(root => root.sync.lastSyncedAt);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const db = await getDatabase();
        let breed = await loadBreed(db, breedId);
        if (!breed) {
          breed = await fetchBreedById(breedId);
          await saveBreed(db, breed);
        }
        if (alive) setState({ breed, loading: false, error: null });
      } catch (error: unknown) {
        if (alive) setState(previous => ({ breed: previous.breed, loading: false, error: errorMessage(error) }));
      }
    })();
    return () => {
      alive = false;
    };
  }, [breedId, lastSyncedAt, attempt]);

  const retry = useCallback(() => {
    setState(previous => ({ ...previous, loading: true, error: null }));
    setAttempt(count => count + 1);
  }, []);

  return { ...state, retry };
}
