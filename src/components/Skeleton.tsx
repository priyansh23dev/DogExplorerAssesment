import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { radius, useTheme } from '../theme';
import { BREED_ROW_HEIGHT } from './BreedRow';

/** A pulsing block. The animation runs on the native thread. */
export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const opacity = useRef(new Animated.Value(0.45)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 650, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.45, duration: 650, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return <Animated.View style={[{ backgroundColor: colors.placeholder, borderRadius: radius.sm, opacity }, style]} />;
}

const ROWS = [0, 1, 2, 3, 4, 5, 6, 7];

/** Stands in for the breed list while the first data is on its way. */
export function BreedListSkeleton() {
  const { colors } = useTheme();
  return (
    <View accessibilityLabel="Loading breeds" testID="list-skeleton">
      <Skeleton style={styles.heading} />
      {ROWS.map(row => (
        <View key={row} style={styles.row}>
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Skeleton style={styles.thumb} />
            <View style={styles.body}>
              <Skeleton style={styles.lineWide} />
              <Skeleton style={styles.lineNarrow} />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { width: 120, height: 14, marginLeft: 20, marginVertical: 13 },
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
  lineWide: { height: 14, width: '62%' },
  lineNarrow: { height: 11, width: '38%', marginTop: 10 },
});
