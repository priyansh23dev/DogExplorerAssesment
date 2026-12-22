import { memo } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { radius, useTheme } from '../theme';

interface Props {
  label: string;
  selected: boolean;
  onPress: () => void;
}

/** A multi-select choice. 44 pt tall, so it is a comfortable touch target. */
export const Chip = memo(function Chip({ label, selected, onPress }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? colors.primary : colors.card,
          borderColor: selected ? colors.primary : colors.border,
        },
      ]}>
      <Text style={[styles.label, { color: selected ? colors.onPrimary : colors.text }]}>{label}</Text>
    </Pressable>
  );
});

/** A read-only label in the same shape. */
export function Tag({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'success' }) {
  const { colors } = useTheme();
  const success = tone === 'success';
  return (
    <Text
      style={[
        styles.tag,
        { backgroundColor: success ? colors.successSoft : colors.cardAlt, color: success ? colors.success : colors.text },
      ]}>
      {label}
    </Text>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
    marginRight: 8,
    marginBottom: 8,
  },
  label: { fontSize: 15, fontWeight: '500' },
  tag: {
    fontSize: 13,
    fontWeight: '500',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    overflow: 'hidden',
    marginRight: 6,
    marginBottom: 6,
  },
});
