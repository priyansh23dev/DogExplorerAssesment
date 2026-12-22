import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CachedImage } from '../components/CachedImage';
import { Tag } from '../components/Chip';
import { EmptyState } from '../components/EmptyState';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { SegmentedTabs } from '../components/SegmentedTabs';
import { Skeleton } from '../components/Skeleton';
import { useBreedDetail } from '../hooks/useBreedDetail';
import { useAppSelector } from '../store/hooks';
import { selectGroupNameById } from '../store/selectors';
import { radius, useTheme } from '../theme';
import type { BreedDetailScreenProps } from '../types/navigation';
import { classifySize } from '../utils/classify';
import { shortGroupName } from '../utils/filters';
import { titleCase } from '../utils/format';
import { GalleryTab } from './detail/GalleryTab';
import { OverviewTab } from './detail/OverviewTab';
import { TraitsTab } from './detail/TraitsTab';

const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'traits', label: 'Traits' },
  { key: 'gallery', label: 'Gallery' },
] as const;
type TabKey = (typeof TABS)[number]['key'];

function DetailSkeleton() {
  return (
    <View style={styles.content} accessibilityLabel="Loading breed" testID="detail-skeleton">
      <Skeleton style={styles.hero} />
      <Skeleton style={styles.skeletonTitle} />
      <Skeleton style={styles.skeletonLine} />
      <Skeleton style={styles.skeletonBlock} />
    </View>
  );
}

function BreedDetail({ route }: BreedDetailScreenProps) {
  const { breedId, name } = route.params;
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { breed, loading, error, retry } = useBreedDetail(breedId);
  const groupNames = useAppSelector(selectGroupNameById);
  const [tab, setTab] = useState<TabKey>(route.params.tab ?? 'overview');

  if (!breed) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        {loading ? (
          <DetailSkeleton />
        ) : (
          <EmptyState
            title={`Couldn't load ${name}`}
            message={error ?? 'This breed is not saved on this device.'}
            actionLabel="Try again"
            onAction={retry}
          />
        )}
      </View>
    );
  }

  const groupName = breed.groupId === null ? undefined : groupNames.get(breed.groupId);
  const size = classifySize(breed.maleWeight, breed.femaleWeight);
  const hero = breed.images[0];

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
      testID="detail-scroll">
      {hero && tab !== 'gallery' ? (
        <CachedImage
          url={hero.medium ?? hero.large ?? hero.thumb ?? hero.url}
          style={styles.hero}
          accessibilityLabel={`Photo of ${breed.name}`}
          detailed
        />
      ) : null}
      <Text style={[styles.name, { color: colors.text }]} accessibilityRole="header">
        {breed.name}
      </Text>
      <Text style={[styles.group, { color: colors.textMuted }]}>{groupName ? shortGroupName(groupName) : 'No group listed'}</Text>
      <View style={styles.tags}>
        <Tag label={size ? titleCase(size) : 'Size unknown'} />
        {breed.hypoallergenic === true ? <Tag label="Hypoallergenic" tone="success" /> : null}
        {breed.coat.length ? <Tag label={`${titleCase(breed.coat.length)} coat`} /> : null}
      </View>

      <View style={styles.tabs}>
        <SegmentedTabs tabs={TABS} selected={tab} onSelect={setTab} />
      </View>

      {tab === 'overview' ? <OverviewTab breed={breed} /> : null}
      {tab === 'traits' ? <TraitsTab breed={breed} /> : null}
      {tab === 'gallery' ? <GalleryTab images={breed.images} breedName={breed.name} /> : null}
    </ScrollView>
  );
}

export default function BreedDetailScreen(props: BreedDetailScreenProps) {
  return (
    <ErrorBoundary what="this breed">
      <BreedDetail {...props} />
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16 },
  hero: { height: 230, borderRadius: radius.lg, marginBottom: 14 },
  name: { fontSize: 28, fontWeight: '800', letterSpacing: -0.4 },
  group: { fontSize: 15, marginTop: 2, marginBottom: 10 },
  tags: { flexDirection: 'row', flexWrap: 'wrap' },
  tabs: { marginTop: 8, marginBottom: 14 },
  skeletonTitle: { height: 26, width: '60%', marginBottom: 10 },
  skeletonLine: { height: 14, width: '35%', marginBottom: 20 },
  skeletonBlock: { height: 180, borderRadius: radius.lg },
});
