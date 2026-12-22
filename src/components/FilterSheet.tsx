import { memo, useMemo, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  coatToggled,
  filtersReset,
  groupToggled,
  hypoToggled,
  sizeToggled,
  temperamentToggled,
} from '../store/filtersSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { selectActiveFilterCount, selectFilters, selectGroups, selectVisibleCount } from '../store/selectors';
import { radius, useTheme } from '../theme';
import { COAT_FILTERS, SIZE_CLASSES, type TemperamentFilter } from '../types/domain';
import { SIZE_LIMITS_KG } from '../utils/classify';
import { shortGroupName, TEMPERAMENT_THRESHOLD } from '../utils/filters';
import { titleCase } from '../utils/format';
import { Chip } from './Chip';

const SIZE_HINT: Record<(typeof SIZE_CLASSES)[number], string> = {
  small: `Small · up to ${SIZE_LIMITS_KG.small} kg`,
  medium: `Medium · ${SIZE_LIMITS_KG.small}–${SIZE_LIMITS_KG.medium} kg`,
  large: `Large · ${SIZE_LIMITS_KG.medium}–${SIZE_LIMITS_KG.large} kg`,
  giant: `Giant · over ${SIZE_LIMITS_KG.large} kg`,
};

const TEMPERAMENT_LABEL: Record<TemperamentFilter, string> = {
  goodWithChildren: 'Good with children',
  goodWithDogs: 'Good with dogs',
  goodWithStrangers: 'Good with strangers',
};
const TEMPERAMENTS = Object.keys(TEMPERAMENT_LABEL) as TemperamentFilter[];

function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.group}>
      <Text style={[styles.groupTitle, { color: colors.text }]} accessibilityRole="header">
        {title}
      </Text>
      {hint ? <Text style={[styles.hint, { color: colors.textMuted }]}>{hint}</Text> : null}
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

/**
 * All filters in one sheet. Choices apply immediately, so the button at the
 * bottom always shows how many breeds match (search included).
 */
export const FilterSheet = memo(function FilterSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const filters = useAppSelector(selectFilters);
  const groups = useAppSelector(selectGroups);
  const activeCount = useAppSelector(selectActiveFilterCount);
  const matches = useAppSelector(selectVisibleCount);

  // An iOS page sheet starts below the status bar by itself; an Android modal is full screen.
  const sheetTop = Platform.OS === 'ios' ? 16 : insets.top + 12;

  const sortedGroups = useMemo(
    () =>
      groups
        .map(group => ({ id: group.id, label: shortGroupName(group.name) }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [groups],
  );

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <View style={[styles.sheet, { backgroundColor: colors.background, paddingTop: sheetTop }]}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
            Filters
          </Text>
          <Pressable
            onPress={() => dispatch(filtersReset())}
            disabled={activeCount === 0}
            accessibilityRole="button"
            accessibilityLabel="Reset all filters"
            testID="reset-filters"
            hitSlop={10}
            style={styles.reset}>
            <Text style={[styles.resetText, { color: activeCount === 0 ? colors.textMuted : colors.primary }]}>
              Reset all
            </Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          <Group title="Breed group">
            {sortedGroups.length === 0 ? (
              <Text style={[styles.hint, { color: colors.textMuted }]}>Groups appear after the first sync.</Text>
            ) : (
              sortedGroups.map(group => (
                <Chip
                  key={group.id}
                  label={group.label}
                  selected={filters.groupIds.includes(group.id)}
                  onPress={() => dispatch(groupToggled(group.id))}
                />
              ))
            )}
          </Group>

          <Group title="Size" hint="From the heaviest adult weight the API lists for the breed.">
            {SIZE_CLASSES.map(size => (
              <Chip
                key={size}
                label={SIZE_HINT[size]}
                selected={filters.sizes.includes(size)}
                onPress={() => dispatch(sizeToggled(size))}
              />
            ))}
          </Group>

          <Group title="Coat length">
            {COAT_FILTERS.map(coat => (
              <Chip
                key={coat}
                label={titleCase(coat)}
                selected={filters.coats.includes(coat)}
                onPress={() => dispatch(coatToggled(coat))}
              />
            ))}
          </Group>

          <Group title="Hypoallergenic">
            <Chip label="Yes" selected={filters.hypoallergenic.includes('yes')} onPress={() => dispatch(hypoToggled('yes'))} />
            <Chip label="No" selected={filters.hypoallergenic.includes('no')} onPress={() => dispatch(hypoToggled('no'))} />
          </Group>

          <Group title="Temperament" hint={`Rated ${TEMPERAMENT_THRESHOLD} or 5 out of 5.`}>
            {TEMPERAMENTS.map(trait => (
              <Chip
                key={trait}
                label={TEMPERAMENT_LABEL[trait]}
                selected={filters.temperament.includes(trait)}
                onPress={() => dispatch(temperamentToggled(trait))}
              />
            ))}
          </Group>
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: colors.border, paddingBottom: insets.bottom + 12 }]}>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            testID="apply-filters"
            style={[styles.done, { backgroundColor: colors.primary }]}>
            <Text style={[styles.doneText, { color: colors.onPrimary }]}>
              {matches === 1 ? 'Show 1 breed' : `Show ${matches} breeds`}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  title: { fontSize: 24, fontWeight: '800' },
  reset: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  resetText: { fontSize: 16, fontWeight: '600' },
  content: { paddingHorizontal: 20, paddingBottom: 24 },
  group: { marginTop: 18 },
  groupTitle: { fontSize: 16, fontWeight: '700' },
  hint: { fontSize: 13, marginTop: 3 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 },
  footer: { paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  done: { minHeight: 52, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  doneText: { fontSize: 17, fontWeight: '700' },
});
