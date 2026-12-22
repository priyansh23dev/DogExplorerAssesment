import { Pressable, StyleSheet, Text, View } from 'react-native';
import { radius, useTheme } from '../theme';

interface Props<T extends string> {
  tabs: readonly { key: T; label: string }[];
  selected: T;
  onSelect: (key: T) => void;
}

export function SegmentedTabs<T extends string>({ tabs, selected, onSelect }: Props<T>) {
  const { colors } = useTheme();
  return (
    <View style={[styles.bar, { backgroundColor: colors.cardAlt }]} accessibilityRole="tablist">
      {tabs.map(tab => {
        const active = tab.key === selected;
        return (
          <Pressable
            key={tab.key}
            onPress={() => onSelect(tab.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            testID={`tab-${tab.key}`}
            style={[styles.tab, active && { backgroundColor: colors.card }]}>
            <Text style={[styles.label, { color: active ? colors.text : colors.textMuted }]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderRadius: radius.md, padding: 4 },
  tab: { flex: 1, minHeight: 44, borderRadius: radius.md - 3, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 15, fontWeight: '600' },
});
