import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { radius, useTheme } from '../theme';

interface Props {
  tone: 'offline' | 'error' | 'warning';
  title: string;
  detail?: string | null;
  actionLabel?: string;
  onAction?: () => void;
}

export const StatusBanner = memo(function StatusBanner({ tone, title, detail, actionLabel, onAction }: Props) {
  const { colors } = useTheme();
  const palette = {
    offline: { bg: colors.offlineBg, fg: colors.offlineText },
    error: { bg: colors.errorBg, fg: colors.errorText },
    warning: { bg: colors.warningBg, fg: colors.warningText },
  }[tone];
  return (
    <View style={[styles.banner, { backgroundColor: palette.bg }]} accessibilityRole="alert" testID={`banner-${tone}`}>
      <View style={styles.text}>
        <Text style={[styles.title, { color: palette.fg }]}>{title}</Text>
        {detail ? (
          <Text style={[styles.detail, { color: palette.fg }]} numberOfLines={3}>
            {detail}
          </Text>
        ) : null}
      </View>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          hitSlop={8}
          style={[styles.action, { borderColor: palette.fg }]}>
          <Text style={[styles.actionText, { color: palette.fg }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 10,
  },
  text: { flex: 1 },
  title: { fontSize: 14, fontWeight: '700' },
  detail: { fontSize: 13, marginTop: 2 },
  action: {
    minHeight: 40,
    minWidth: 64,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },
  actionText: { fontSize: 14, fontWeight: '700' },
});
