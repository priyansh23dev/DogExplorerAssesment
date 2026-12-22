import { memo, useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import {
  coatToggled,
  filtersReset,
  groupToggled,
  hypoToggled,
  sizeToggled,
  temperamentToggled,
} from '../store/filtersSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { selectFilters, selectGroupNameById } from '../store/selectors';
import { radius, useTheme } from '../theme';
import type { TemperamentFilter } from '../types/domain';
import { shortGroupName } from '../utils/filters';
import { titleCase } from '../utils/format';

const TEMPERAMENT: Record<TemperamentFilter, string> = {
  goodWithChildren: 'Good with children',
  goodWithDogs: 'Good with dogs',
  goodWithStrangers: 'Good with strangers',
};

/**
 * The filters in force, each removable with one tap, so the user can see why
 * the list is short and undo one choice without opening the sheet.
 */
export const ActiveFilters = memo(function ActiveFilters() {
  const { colors } = useTheme();
  const dispatch = useAppDispatch();
  const filters = useAppSelector(selectFilters);
  const groupNames = useAppSelector(selectGroupNameById);

  const chips = useMemo(
    () => [
      ...filters.groupIds.map(id => ({
        key: `group-${id}`,
        label: shortGroupName(groupNames.get(id) ?? 'Group'),
        remove: () => dispatch(groupToggled(id)),
      })),
      ...filters.sizes.map(size => ({
        key: `size-${size}`,
        label: titleCase(size),
        remove: () => dispatch(sizeToggled(size)),
      })),
      ...filters.coats.map(coat => ({
        key: `coat-${coat}`,
        label: `${titleCase(coat)} coat`,
        remove: () => dispatch(coatToggled(coat)),
      })),
      ...filters.hypoallergenic.map(choice => ({
        key: `hypo-${choice}`,
        label: choice === 'yes' ? 'Hypoallergenic' : 'Not hypoallergenic',
        remove: () => dispatch(hypoToggled(choice)),
      })),
      ...filters.temperament.map(trait => ({
        key: `temperament-${trait}`,
        label: TEMPERAMENT[trait],
        remove: () => dispatch(temperamentToggled(trait)),
      })),
    ],
    [filters, groupNames, dispatch],
  );

  if (chips.length === 0) return null;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.row}
      contentContainerStyle={styles.content}
      testID="active-filters">
      {chips.map(chip => (
        <Pressable
          key={chip.key}
          onPress={chip.remove}
          accessibilityRole="button"
          accessibilityLabel={`Remove filter: ${chip.label}`}
          style={[styles.chip, { backgroundColor: colors.primarySoft }]}>
          <Text style={[styles.label, { color: colors.primary }]}>{chip.label}</Text>
          <Text style={[styles.cross, { color: colors.primary }]}>✕</Text>
        </Pressable>
      ))}
      {chips.length > 1 ? (
        <Pressable
          onPress={() => dispatch(filtersReset())}
          accessibilityRole="button"
          accessibilityLabel="Clear all filters"
          style={styles.clear}>
          <Text style={[styles.clearText, { color: colors.textMuted }]}>Clear all</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  row: { marginTop: 10, marginHorizontal: -16, flexGrow: 0 },
  content: { paddingHorizontal: 16, alignItems: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 40,
    paddingLeft: 14,
    paddingRight: 12,
    borderRadius: radius.pill,
    marginRight: 8,
  },
  label: { fontSize: 14, fontWeight: '600' },
  cross: { fontSize: 12, fontWeight: '700', marginLeft: 8 },
  clear: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 8 },
  clearText: { fontSize: 14, fontWeight: '600' },
});
