import { memo } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { radius, useTheme } from '../theme';

interface Props {
  value: string;
  onChangeText: (text: string) => void;
  filterCount: number;
  onOpenFilters: () => void;
}

export const SearchBar = memo(function SearchBar({ value, onChangeText, filterCount, onOpenFilters }: Props) {
  const { colors } = useTheme();
  const active = filterCount > 0;
  return (
    <View style={styles.row}>
      <View style={[styles.field, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={styles.icon} accessible={false}>
          🔍
        </Text>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder="Search breeds"
          placeholderTextColor={colors.textMuted}
          style={[styles.input, { color: colors.text }]}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          accessibilityLabel="Search breeds"
          testID="search-input"
        />
        {value.length > 0 ? (
          <Pressable
            onPress={() => onChangeText('')}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            style={styles.clear}>
            <Text style={[styles.clearText, { color: colors.textMuted }]}>✕</Text>
          </Pressable>
        ) : null}
      </View>
      <Pressable
        onPress={onOpenFilters}
        accessibilityRole="button"
        accessibilityLabel={active ? `Filters, ${filterCount} active` : 'Filters'}
        testID="open-filters"
        style={[
          styles.filter,
          { backgroundColor: active ? colors.primary : colors.card, borderColor: active ? colors.primary : colors.border },
        ]}>
        <Text style={[styles.filterText, { color: active ? colors.onPrimary : colors.text }]}>
          {active ? `Filters · ${filterCount}` : 'Filters'}
        </Text>
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  field: {
    flex: 1,
    height: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 12,
  },
  icon: { fontSize: 15, marginRight: 8, opacity: 0.7 },
  input: { flex: 1, fontSize: 16, paddingVertical: 0, height: 48 },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  clearText: { fontSize: 15 },
  filter: {
    height: 48,
    minWidth: 84,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  filterText: { fontSize: 15, fontWeight: '600' },
});
