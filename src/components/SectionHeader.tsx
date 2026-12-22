import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';

export const SECTION_HEADER_HEIGHT = 40;

export const SectionHeader = memo(function SectionHeader({ title, count }: { title: string; count: number }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.header, { backgroundColor: colors.background }]} accessibilityRole="header">
      <Text style={[styles.title, { color: colors.text }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
        {title}
      </Text>
      <Text style={[styles.count, { color: colors.textMuted }]} maxFontSizeMultiplier={1.3}>
        {count}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  header: {
    height: SECTION_HEADER_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  title: { fontSize: 14, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase', flex: 1 },
  count: { fontSize: 13, fontWeight: '600' },
});
