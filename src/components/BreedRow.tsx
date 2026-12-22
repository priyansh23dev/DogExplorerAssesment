import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { radius, useTheme } from '../theme';
import type { BreedSummary } from '../types/domain';
import { titleCase } from '../utils/format';
import { CachedImage } from './CachedImage';

/** Fixed, so the list can compute positions without measuring rows. */
export const BREED_ROW_HEIGHT = 88;

interface Props {
  breed: BreedSummary;
  groupName: string;
  onPress: (breed: BreedSummary) => void;
}

/**
 * One list row. It receives a small summary object whose identity only
 * changes when the cache is re-read, so React.memo skips it on every search
 * keystroke, filter change and sync progress update.
 */
export const BreedRow = memo(function BreedRow({ breed, groupName, onPress }: Props) {
  const { colors } = useTheme();
  const size = breed.size ? titleCase(breed.size) : 'Size unknown';
  const hypoallergenic = breed.hypoallergenic === true;
  return (
    <Pressable
      onPress={() => onPress(breed)}
      accessibilityRole="button"
      accessibilityLabel={`${breed.name}, ${groupName}, ${size}${hypoallergenic ? ', hypoallergenic' : ''}`}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <CachedImage url={breed.thumbUrl} style={styles.thumb} />
        <View style={styles.body}>
          <Text style={[styles.name, { color: colors.text }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
            {breed.name}
          </Text>
          <Text style={[styles.group, { color: colors.textMuted }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
            {groupName}
          </Text>
          <View style={styles.meta}>
            <Text
              style={[styles.pill, { backgroundColor: colors.cardAlt, color: colors.text }]}
              maxFontSizeMultiplier={1.2}>
              {size}
            </Text>
            {hypoallergenic ? (
              <Text
                style={[styles.pill, { backgroundColor: colors.successSoft, color: colors.success }]}
                maxFontSizeMultiplier={1.2}>
                Hypoallergenic
              </Text>
            ) : null}
          </View>
        </View>
        <Text style={[styles.chevron, { color: colors.textMuted }]}>›</Text>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { height: BREED_ROW_HEIGHT, paddingHorizontal: 16, paddingBottom: 8 },
  card: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
  },
  thumb: { width: 60, height: 60, borderRadius: radius.md },
  body: { flex: 1, marginLeft: 12 },
  name: { fontSize: 16, fontWeight: '600' },
  group: { fontSize: 13, marginTop: 1 },
  meta: { flexDirection: 'row', marginTop: 5 },
  pill: {
    fontSize: 11,
    fontWeight: '600',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    overflow: 'hidden',
    marginRight: 6,
  },
  chevron: { fontSize: 24, marginLeft: 4, marginRight: 2 },
});
