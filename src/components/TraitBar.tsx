import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';

const STEPS = [1, 2, 3, 4, 5];

interface Props {
  label: string;
  /** 1–5, or null when the API has no value. */
  score: number | null;
}

/** A 1–5 score as five segments, with the number written out as well. */
export const TraitBar = memo(function TraitBar({ label, score }: Props) {
  const { colors } = useTheme();
  const known = score !== null;
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={known ? `${label}: ${score} out of 5` : `${label}: no data`}>
      <View style={styles.head}>
        <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
        <Text style={[styles.value, { color: known ? colors.text : colors.textMuted }]}>
          {known ? `${score} / 5` : 'No data'}
        </Text>
      </View>
      <View style={styles.track}>
        {STEPS.map(step => (
          <View
            key={step}
            style={[
              styles.segment,
              { backgroundColor: known && step <= score ? colors.primary : colors.track },
              !known && styles.unknown,
            ]}
          />
        ))}
      </View>
    </View>
  );
});

/** A continuous value shown against a stated maximum. */
export const MeterBar = memo(function MeterBar({
  label,
  value,
  max,
  unit,
}: {
  label: string;
  value: number | null;
  max: number;
  unit: string;
}) {
  const { colors } = useTheme();
  const known = value !== null;
  const share = known ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <View style={styles.row} accessible accessibilityLabel={known ? `${label}: ${value} ${unit}` : `${label}: no data`}>
      <View style={styles.head}>
        <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
        <Text style={[styles.value, { color: known ? colors.text : colors.textMuted }]}>
          {known ? `${value} ${unit}` : 'No data'}
        </Text>
      </View>
      <View style={[styles.meter, { backgroundColor: colors.track }, !known && styles.unknown]}>
        <View style={[styles.meterFill, { backgroundColor: colors.primary, width: `${share * 100}%` }]} />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  row: { marginBottom: 16 },
  head: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  label: { fontSize: 15, fontWeight: '500' },
  value: { fontSize: 14, fontWeight: '600' },
  track: { flexDirection: 'row' },
  segment: { flex: 1, height: 10, borderRadius: 5, marginRight: 4 },
  unknown: { opacity: 0.5 },
  meter: { height: 10, borderRadius: 5, overflow: 'hidden' },
  meterFill: { height: 10, borderRadius: 5 },
});
