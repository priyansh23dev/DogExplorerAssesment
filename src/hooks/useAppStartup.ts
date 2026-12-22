import NetInfo from '@react-native-community/netinfo';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { config } from '../config';
import { useAppDispatch } from '../store/hooks';
import { services } from '../store/services';
import { connectivityChanged } from '../store/syncSlice';
import { bootstrap, syncIfStale, syncNow } from '../store/thunks';
import { imageCache } from '../utils/imageCacheInstance';
import { applySavedTheme } from './useThemeToggle';

/** How long start-up waits for the first connectivity report before trying the network anyway. */
const CONNECTIVITY_WAIT_MS = 1500;

/**
 * Wires the app to the outside world, once:
 *  - reads the SQLite cache into the store straight away,
 *  - tracks connectivity and syncs when the device comes back online,
 *  - syncs in the background at start and when returning to the foreground with stale data.
 *
 * "Online" means the device has a network connection. Whether the API is
 * actually reachable is only known by trying, which is what the sync does.
 */
export function useAppStartup(): void {
  const dispatch = useAppDispatch();

  useEffect(() => {
    let previous: boolean | null = null;
    let reportArrived: () => void = () => undefined;
    const firstReport = new Promise<void>(resolve => {
      reportArrived = resolve;
    });

    const unsubscribe = NetInfo.addEventListener(state => {
      const online = state.isConnected !== false;
      dispatch(connectivityChanged(online));
      reportArrived();
      if (previous === false && online) dispatch(syncNow(services));
      previous = online;
    });

    const waited = new Promise<void>(resolve => setTimeout(resolve, CONNECTIVITY_WAIT_MS));
    dispatch(bootstrap(services, Promise.race([firstReport, waited])));
    applySavedTheme();
    imageCache.init();

    const appState = AppState.addEventListener('change', next => {
      if (next === 'active') dispatch(syncIfStale(services, config.syncStaleMs));
    });

    return () => {
      unsubscribe();
      appState.remove();
    };
  }, [dispatch]);
}
