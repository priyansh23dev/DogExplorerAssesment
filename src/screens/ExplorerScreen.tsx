import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  View,
  type SectionListData,
  type SectionListRenderItemInfo,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActiveFilters } from '../components/ActiveFilters';
import { BREED_ROW_HEIGHT, BreedRow } from '../components/BreedRow';
import { EmptyState } from '../components/EmptyState';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { FilterSheet } from '../components/FilterSheet';
import { SearchBar } from '../components/SearchBar';
import { SECTION_HEADER_HEIGHT, SectionHeader } from '../components/SectionHeader';
import { BreedListSkeleton } from '../components/Skeleton';
import { StatusBanner } from '../components/StatusBanner';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useNow } from '../hooks/useNow';
import { useThemeToggle } from '../hooks/useThemeToggle';
import { filtersReset, queryChanged } from '../store/filtersSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import {
  selectActiveFilterCount,
  selectFilters,
  selectGroupNameById,
  selectSections,
  selectTotalCount,
  selectVisibleCount,
} from '../store/selectors';
import { services } from '../store/services';
import { syncNow } from '../store/thunks';
import { radius, useTheme } from '../theme';
import type { BreedSummary } from '../types/domain';
import type { ExplorerScreenProps } from '../types/navigation';
import { shortGroupName, type BreedSection } from '../utils/filters';
import { describeSyncError, formatRelativeTime } from '../utils/format';
import { fixedSectionLayout } from '../utils/sectionLayout';

const SEARCH_DEBOUNCE_MS = 250;
/** "Sync now" is offered once the last complete sync is at least this old. */
const SYNC_BUTTON_AFTER_MS = 60000;
const keyOf = (breed: BreedSummary) => breed.id;

/**
 * "283 breeds · Synced 5 min ago" with a button to sync now. While a sync
 * runs, the text counts the pages and the button becomes a spinner.
 */
function SyncRow({ onSync, pulled }: { onSync: () => void; pulled: boolean }) {
  const { colors } = useTheme();
  const now = useNow(10000);
  const status = useAppSelector(state => state.sync.status);
  const progress = useAppSelector(state => state.sync.progress);
  const lastSyncedAt = useAppSelector(state => state.sync.lastSyncedAt);
  const online = useAppSelector(state => state.sync.online);
  const total = useAppSelector(selectTotalCount);
  const visible = useAppSelector(selectVisibleCount);

  const syncing = status === 'syncing';
  const offline = online === false;
  const count = visible === total ? `${total} breeds` : `${visible} of ${total} breeds`;
  let sync: string;
  if (syncing) {
    sync = progress ? `Syncing, page ${progress.done} of ${progress.total}` : 'Syncing…';
  } else if (lastSyncedAt === null) {
    sync = 'Not synced yet';
  } else {
    sync = `Synced ${formatRelativeTime(lastSyncedAt, now)}`;
  }
  // Right after a sync there is nothing new to fetch, so the button stays away for a minute.
  // One indicator at a time: a sync started by pulling the list already shows the list's own spinner.
  const showButton = syncing
    ? !pulled
    : lastSyncedAt === null || now - lastSyncedAt >= SYNC_BUTTON_AFTER_MS;

  return (
    <View style={styles.syncBlock}>
      <View style={styles.syncRow}>
        <Text
          style={[styles.syncLine, { color: colors.textMuted }]}
          numberOfLines={1}
          testID="sync-line"
          accessibilityLiveRegion="polite">
          {count} · {sync}
        </Text>
        {showButton ? (
          <Pressable
            onPress={onSync}
            disabled={syncing || offline}
            accessibilityRole="button"
            accessibilityLabel={syncing ? 'Syncing' : offline ? 'Sync unavailable while offline' : 'Sync now'}
            accessibilityState={{ disabled: syncing || offline, busy: syncing }}
            testID="sync-now"
            hitSlop={8}
            style={({ pressed }) => [
              styles.syncButton,
              { backgroundColor: colors.primarySoft },
              offline && { backgroundColor: colors.cardAlt },
              pressed && styles.pressed,
            ]}>
            {syncing ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Text style={[styles.syncButtonText, { color: offline ? colors.textMuted : colors.primary }]}>
                {offline ? 'Offline' : '↻  Sync now'}
              </Text>
            )}
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/** Switches between the light and the dark theme; the choice is remembered. */
function ThemeButton() {
  const { colors } = useTheme();
  const { dark, toggle } = useThemeToggle();
  return (
    <Pressable
      onPress={toggle}
      accessibilityRole="button"
      accessibilityLabel={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      testID="theme-toggle"
      hitSlop={6}
      style={[styles.themeButton, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.themeText, { color: colors.text }]}>{dark ? '☀  Light' : '☾  Dark'}</Text>
    </Pressable>
  );
}

function Banners({ onRetry }: { onRetry: () => void }) {
  const online = useAppSelector(state => state.sync.online);
  const status = useAppSelector(state => state.sync.status);
  const message = useAppSelector(state => state.sync.message);
  const total = useAppSelector(selectTotalCount);

  if (online === false) {
    return (
      <StatusBanner
        tone="offline"
        title="You're offline"
        detail={total > 0 ? 'Showing the breeds saved on this device.' : 'Connect to the internet to load the breeds.'}
      />
    );
  }
  if (status === 'error') {
    return (
      <StatusBanner
        tone="error"
        title={total > 0 ? "Couldn't sync" : "Couldn't load the breeds"}
        detail={`${describeSyncError(message)}${total > 0 ? ' The breeds saved on this device are still shown.' : ''}`}
        actionLabel="Retry"
        onAction={onRetry}
      />
    );
  }
  if (status === 'partial') {
    return (
      <StatusBanner
        tone="warning"
        title="Sync incomplete"
        detail={`${message ?? 'Some data could not be loaded.'} Nothing saved earlier was removed.`}
        actionLabel="Retry"
        onAction={onRetry}
      />
    );
  }
  return null;
}

function Explorer({ navigation }: ExplorerScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();

  const sections = useAppSelector(selectSections);
  const groupNames = useAppSelector(selectGroupNameById);
  const total = useAppSelector(selectTotalCount);
  const cacheLoaded = useAppSelector(state => state.breeds.cacheLoaded);
  const cacheError = useAppSelector(state => state.breeds.cacheError);
  const syncing = useAppSelector(state => state.sync.status === 'syncing');
  const online = useAppSelector(state => state.sync.online);
  const filterCount = useAppSelector(selectActiveFilterCount);
  const storedQuery = useAppSelector(state => state.filters.query);

  const [text, setText] = useState(storedQuery);
  const debounced = useDebouncedValue(text, SEARCH_DEBOUNCE_MS);
  useEffect(() => {
    dispatch(queryChanged(debounced));
  }, [debounced, dispatch]);

  const [filtersOpen, setFiltersOpen] = useState(false);
  const openFilters = useCallback(() => setFiltersOpen(true), []);
  const closeFilters = useCallback(() => setFiltersOpen(false), []);

  const [pulling, setPulling] = useState(false);
  const refresh = useCallback(() => {
    dispatch(syncNow(services));
  }, [dispatch]);
  const onPull = useCallback(() => {
    setPulling(true);
    dispatch(syncNow(services)).finally(() => setPulling(false));
  }, [dispatch]);

  const openBreed = useCallback(
    (breed: BreedSummary) => navigation.navigate('BreedDetail', { breedId: breed.id, name: breed.name }),
    [navigation],
  );

  const renderItem = useCallback(
    ({ item }: SectionListRenderItemInfo<BreedSummary, BreedSection>) => {
      const group = item.groupId === null ? undefined : groupNames.get(item.groupId);
      return <BreedRow breed={item} groupName={group ? shortGroupName(group) : 'No group'} onPress={openBreed} />;
    },
    [groupNames, openBreed],
  );
  const renderSectionHeader = useCallback(
    ({ section }: { section: SectionListData<BreedSummary, BreedSection> }) => (
      <SectionHeader title={section.title} count={section.data.length} />
    ),
    [],
  );
  const itemLayout = useMemo(
    () => fixedSectionLayout(sections.map(section => section.data.length), BREED_ROW_HEIGHT, SECTION_HEADER_HEIGHT),
    [sections],
  );
  const getItemLayout = useCallback((_: unknown, index: number) => itemLayout(index), [itemLayout]);

  // A new search or filter starts at the top; otherwise the result can sit above the viewport.
  const listRef = useRef<SectionList<BreedSummary, BreedSection>>(null);
  const filters = useAppSelector(selectFilters);
  const hasRows = sections.length > 0;
  useEffect(() => {
    if (hasRows) listRef.current?.scrollToLocation({ sectionIndex: 0, itemIndex: 0, viewOffset: 0, animated: false });
    // Deliberately not on `hasRows`: only a changed question moves the list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storedQuery, filters]);

  const clearAll = useCallback(() => {
    setText('');
    dispatch(queryChanged(''));
    dispatch(filtersReset());
  }, [dispatch]);

  const waitingForFirstData = !cacheLoaded || (total === 0 && syncing);

  let body;
  if (waitingForFirstData) {
    body = <BreedListSkeleton />;
  } else if (cacheError && total === 0) {
    body = <EmptyState title="Couldn't open saved breeds" message={cacheError} actionLabel="Try again" onAction={refresh} />;
  } else if (total === 0) {
    body = (
      <EmptyState
        title="No breeds yet"
        message={
          online === false
            ? 'Nothing is saved on this device yet. Breeds load automatically when you are back online.'
            : 'The breeds could not be loaded. Check your connection and try again.'
        }
        actionLabel={online === false ? undefined : 'Try again'}
        onAction={refresh}
      />
    );
  } else {
    body = (
      <SectionList
        ref={listRef}
        sections={sections}
        keyExtractor={keyOf}
        renderItem={renderItem}
        renderSectionHeader={renderSectionHeader}
        getItemLayout={getItemLayout}
        stickySectionHeadersEnabled
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        updateCellsBatchingPeriod={40}
        windowSize={9}
        removeClippedSubviews={Platform.OS === 'android'}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={onPull} tintColor={colors.primary} colors={[colors.primary]} />}
        ListEmptyComponent={
          <EmptyState
            title="No breeds match"
            message="Try a different search or remove some filters."
            actionLabel="Clear search and filters"
            onAction={clearAll}
          />
        }
        testID="breed-list"
      />
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
            Dog Breeds
          </Text>
          <ThemeButton />
        </View>
        <SyncRow onSync={refresh} pulled={pulling} />
        <SearchBar value={text} onChangeText={setText} filterCount={filterCount} onOpenFilters={openFilters} />
        <ActiveFilters />
        <Banners onRetry={refresh} />
      </View>
      <View style={styles.list}>{body}</View>
      <FilterSheet visible={filtersOpen} onClose={closeFilters} />
    </View>
  );
}

export default function ExplorerScreen(props: ExplorerScreenProps) {
  return (
    <ErrorBoundary what="the breed list">
      <Explorer {...props} />
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 30, fontWeight: '800', letterSpacing: -0.5 },
  themeButton: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeText: { fontSize: 14, fontWeight: '600' },
  syncBlock: { marginTop: 4, marginBottom: 10 },
  syncRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36 },
  syncLine: { fontSize: 13, flex: 1, marginRight: 10 },
  syncButton: {
    minHeight: 36,
    minWidth: 104,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncButtonText: { fontSize: 13, fontWeight: '700' },
  pressed: { opacity: 0.6 },
  list: { flex: 1 },
});
