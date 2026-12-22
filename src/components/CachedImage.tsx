import { memo, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageResizeMode,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../theme';
import { imageCache } from '../utils/imageCacheInstance';

type State = { status: 'loading' } | { status: 'ready'; uri: string } | { status: 'error' };

const toUri = (path: string) => `file://${path}`;

function initialState(url: string | null): State {
  if (!url) return { status: 'error' };
  const path = imageCache.peek(url);
  return path ? { status: 'ready', uri: toUri(path) } : { status: 'loading' };
}

interface Props {
  url: string | null;
  style?: StyleProp<ViewStyle>;
  resizeMode?: ImageResizeMode;
  accessibilityLabel?: string;
  /** Large images show a spinner and a retry message; list thumbnails stay quiet. */
  detailed?: boolean;
}

/**
 * An image served from the disk cache. A file already on disk is shown on
 * the first render; otherwise a placeholder is shown while it downloads.
 * A broken URL, a failed download or an unreadable file ends in a fallback,
 * never in an empty or crashing view.
 */
export const CachedImage = memo(function CachedImage({
  url,
  style,
  resizeMode = 'cover',
  accessibilityLabel,
  detailed = false,
}: Props) {
  const { colors } = useTheme();
  const [shownUrl, setShownUrl] = useState(url);
  const [state, setState] = useState<State>(() => initialState(url));
  const repaired = useRef(false);

  if (shownUrl !== url) {
    // The row was reused for another image: start over during this render.
    setShownUrl(url);
    setState(initialState(url));
    repaired.current = false;
  }

  const loading = state.status === 'loading';
  useEffect(() => {
    if (!url || !loading) return;
    let alive = true;
    imageCache.ensure(url).then(
      path => alive && setState({ status: 'ready', uri: toUri(path) }),
      () => alive && setState({ status: 'error' }),
    );
    return () => {
      alive = false;
    };
  }, [url, loading]);

  const onImageError = () => {
    if (!url) return;
    // The file was removed by the system or is corrupt: forget it and fetch it once more.
    imageCache.invalidate(url).finally(() => {
      setState(repaired.current ? { status: 'error' } : { status: 'loading' });
      repaired.current = true;
    });
  };

  const retry = () => {
    repaired.current = false;
    setState(initialState(url));
  };

  return (
    <View style={[styles.box, { backgroundColor: colors.placeholder }, style]}>
      {state.status === 'ready' ? (
        <Image
          source={{ uri: state.uri }}
          style={StyleSheet.absoluteFill}
          resizeMode={resizeMode}
          onError={onImageError}
          accessibilityLabel={accessibilityLabel}
          accessible={Boolean(accessibilityLabel)}
        />
      ) : null}
      {state.status === 'loading' && detailed ? <ActivityIndicator color={colors.textMuted} /> : null}
      {state.status === 'error' ? (
        detailed && url ? (
          <Pressable onPress={retry} accessibilityRole="button" style={styles.retry} hitSlop={12}>
            <Text style={styles.glyph}>🐾</Text>
            <Text style={[styles.retryText, { color: colors.textMuted }]}>
              Image unavailable. Tap to try again.
            </Text>
          </Pressable>
        ) : (
          <Text style={styles.glyph} accessibilityLabel="No image">
            🐾
          </Text>
        )
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  box: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  glyph: { fontSize: 22, opacity: 0.55 },
  retry: { alignItems: 'center', padding: 16, minHeight: 44, justifyContent: 'center' },
  retryText: { fontSize: 13, marginTop: 6, textAlign: 'center' },
});
