import { useCallback, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ListRenderItemInfo,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { CachedImage } from '../../components/CachedImage';
import { radius, useTheme } from '../../theme';
import type { BreedImage } from '../../types/domain';
import { titleCase } from '../../utils/format';
import { Card, LinkText } from './OverviewTab';

const VARIANTS = ['medium', 'large', 'original'] as const;
type Variant = (typeof VARIANTS)[number];
const VARIANT_LABEL: Record<Variant, string> = { medium: 'Medium', large: 'Large', original: 'Original' };

/** The asked-for variant, or the nearest one the API supplied for this image. */
function urlFor(image: BreedImage, variant: Variant): string | null {
  const order =
    variant === 'medium'
      ? [image.medium, image.large, image.url, image.thumb]
      : variant === 'large'
        ? [image.large, image.url, image.medium, image.thumb]
        : [image.url, image.large, image.medium, image.thumb];
  return order.find(candidate => candidate !== null) ?? null;
}

const keyOf = (image: BreedImage) => image.id;
const THUMB = 64;
const SIDE = 16;

/**
 * Swipeable gallery. Nothing here is downloaded until this tab is opened, and
 * then only the page on screen and its neighbours: the pager is virtualised.
 * Thumbnails are used for the strip, the chosen variant for the page.
 */
export function GalleryTab({ images, breedName }: { images: BreedImage[]; breedName: string }) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const pageWidth = width - SIDE * 2;
  const pageHeight = Math.round(pageWidth * 0.8);
  const [index, setIndex] = useState(0);
  const [variant, setVariant] = useState<Variant>('medium');
  const pager = useRef<FlatList<BreedImage>>(null);

  const onScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const next = Math.round(event.nativeEvent.contentOffset.x / pageWidth);
      setIndex(Math.max(0, Math.min(images.length - 1, next)));
    },
    [images.length, pageWidth],
  );
  const goTo = useCallback((next: number) => {
    setIndex(next);
    pager.current?.scrollToIndex({ index: next, animated: true });
  }, []);
  const getItemLayout = useCallback(
    (_: unknown, item: number) => ({ length: pageWidth, offset: pageWidth * item, index: item }),
    [pageWidth],
  );
  const renderPage = useCallback(
    ({ item, index: position }: ListRenderItemInfo<BreedImage>) => (
      <CachedImage
        url={urlFor(item, variant)}
        style={{ width: pageWidth, height: pageHeight }}
        resizeMode="contain"
        accessibilityLabel={`${breedName}, photo ${position + 1} of ${images.length}`}
        detailed
      />
    ),
    [variant, pageWidth, pageHeight, breedName, images.length],
  );
  const pagerStyle = useMemo(
    () => [styles.pager, { height: pageHeight, backgroundColor: colors.placeholder }],
    [pageHeight, colors.placeholder],
  );

  if (images.length === 0) {
    return (
      <Card title="Gallery">
        <Text style={[styles.text, { color: colors.textMuted }]}>There are no photos of this breed yet.</Text>
      </Card>
    );
  }

  const current = images[Math.min(index, images.length - 1)];
  const { author, license, licenseUrl, source, sourceUrl } = current.attribution;
  const hasAttribution = [author, license, licenseUrl, source, sourceUrl].some(value => value !== null);

  return (
    <View>
      <View style={pagerStyle}>
        <FlatList
          ref={pager}
          data={images}
          keyExtractor={keyOf}
          renderItem={renderPage}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onScrollEnd}
          getItemLayout={getItemLayout}
          initialNumToRender={1}
          maxToRenderPerBatch={1}
          windowSize={3}
          extraData={variant}
          testID="gallery-pager"
        />
        <Text style={styles.counter} accessibilityLabel={`Photo ${index + 1} of ${images.length}`}>
          {index + 1} / {images.length}
        </Text>
      </View>

      {images.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
          {images.map((image, position) => (
            <Pressable
              key={image.id}
              onPress={() => goTo(position)}
              accessibilityRole="button"
              accessibilityLabel={`Show photo ${position + 1}`}
              accessibilityState={{ selected: position === index }}
              style={[styles.thumbFrame, { borderColor: position === index ? colors.primary : 'transparent' }]}>
              <CachedImage url={image.thumb ?? image.medium} style={styles.thumb} />
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      <View style={styles.variants}>
        <Text style={[styles.variantsLabel, { color: colors.textMuted }]}>Image size</Text>
        {VARIANTS.map(option => {
          const active = option === variant;
          return (
            <Pressable
              key={option}
              onPress={() => setVariant(option)}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              testID={`variant-${option}`}
              style={[
                styles.variant,
                { backgroundColor: active ? colors.primary : colors.card, borderColor: active ? colors.primary : colors.border },
              ]}>
              <Text style={[styles.variantText, { color: active ? colors.onPrimary : colors.text }]}>
                {VARIANT_LABEL[option]}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Card title="Photo credit">
        {hasAttribution ? (
          <>
            <Text style={[styles.text, { color: colors.text }]}>
              <Text style={{ color: colors.textMuted }}>Author  </Text>
              {author ?? 'Not stated'}
            </Text>
            <Text style={[styles.text, { color: colors.text }]}>
              <Text style={{ color: colors.textMuted }}>License  </Text>
              {license ?? 'Not stated'}
            </Text>
            <Text style={[styles.text, { color: colors.text }]}>
              <Text style={{ color: colors.textMuted }}>Source  </Text>
              {source ? titleCase(source) : 'Not stated'}
            </Text>
            {licenseUrl ? <LinkText label="Read the license" url={licenseUrl} /> : null}
            {sourceUrl ? <LinkText label="Open the original source" url={sourceUrl} /> : null}
          </>
        ) : (
          <Text style={[styles.text, { color: colors.textMuted }]}>The API gives no credit for this photo.</Text>
        )}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  pager: { borderRadius: radius.lg, overflow: 'hidden' },
  counter: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    color: '#FFFFFF',
    backgroundColor: 'rgba(0,0,0,0.6)',
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  strip: { marginTop: 10 },
  thumbFrame: { borderWidth: 2, borderRadius: radius.md + 2, marginRight: 6, padding: 1 },
  thumb: { width: THUMB, height: THUMB, borderRadius: radius.md },
  variants: { flexDirection: 'row', alignItems: 'center', marginVertical: 12 },
  variantsLabel: { fontSize: 13, marginRight: 10 },
  variant: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
    marginRight: 8,
  },
  variantText: { fontSize: 14, fontWeight: '600' },
  text: { fontSize: 15, lineHeight: 24 },
});
