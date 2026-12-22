import type { ReactNode } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Tag } from '../../components/Chip';
import { radius, useTheme } from '../../theme';
import type { Breed } from '../../types/domain';
import { formatRange, hasRange, titleCase } from '../../utils/format';

/** Full names of the registries the API abbreviates in `recognized_by`. */
const KENNEL_CLUBS: Record<string, string> = {
  AKC: 'American Kennel Club',
  UKC: 'United Kennel Club',
  FCI: 'Fédération Cynologique Internationale',
  KC: 'The Kennel Club (UK)',
  CKC: 'Canadian Kennel Club',
  ANKC: 'Australian National Kennel Council',
  NZKC: 'New Zealand Kennel Club',
};

const MISSING = 'Not available';

export function Card({ title, children }: { title: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.cardTitle, { color: colors.text }]} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string | null }) {
  const { colors } = useTheme();
  return (
    <View style={styles.fact} accessible accessibilityLabel={`${label}: ${value ?? MISSING}`}>
      <Text style={[styles.factLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.factValue, { color: value === null ? colors.textMuted : colors.text }]}>{value ?? MISSING}</Text>
    </View>
  );
}

export function LinkText({ label, url }: { label: string; url: string }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => Linking.openURL(url).catch(() => undefined)}
      accessibilityRole="link"
      accessibilityLabel={label}
      hitSlop={6}
      style={styles.link}>
      <Text style={[styles.linkText, { color: colors.primary }]}>{label} ↗</Text>
    </Pressable>
  );
}

export function OverviewTab({ breed }: { breed: Breed }) {
  const { colors } = useTheme();
  const { origin, coat } = breed;
  const hasOrigin = origin.era !== null || origin.region !== null || origin.country !== null;
  const sameSize =
    !hasRange(breed.femaleWeight) && !hasRange(breed.femaleHeight); /* some breeds list one sex only */

  return (
    <View>
      <Card title="About">
        <Text style={[styles.body, { color: breed.description ? colors.text : colors.textMuted }]}>
          {breed.description ?? 'No description is available for this breed.'}
        </Text>
      </Card>

      <Card title="Size and lifespan">
        <Fact label="Life expectancy" value={formatRange(breed.life, 'years')} />
        <View style={styles.pair}>
          <View style={styles.half}>
            <Text style={[styles.sex, { color: colors.text }]}>Male</Text>
            <Fact label="Weight" value={formatRange(breed.maleWeight, 'kg')} />
            <Fact label="Height" value={formatRange(breed.maleHeight, 'cm')} />
          </View>
          <View style={styles.half}>
            <Text style={[styles.sex, { color: colors.text }]}>Female</Text>
            <Fact label="Weight" value={formatRange(breed.femaleWeight, 'kg')} />
            <Fact label="Height" value={formatRange(breed.femaleHeight, 'cm')} />
          </View>
        </View>
        {sameSize ? (
          <Text style={[styles.note, { color: colors.textMuted }]}>The API lists no female measurements for this breed.</Text>
        ) : null}
      </Card>

      <Card title="Origin">
        {hasOrigin ? (
          <>
            <Fact label="Era" value={origin.era} />
            <Fact label="Region" value={origin.region} />
            <Fact label="Country" value={origin.country} />
          </>
        ) : (
          <Text style={[styles.body, { color: colors.textMuted }]}>No origin information is available.</Text>
        )}
      </Card>

      <Card title="Coat">
        <Fact label="Type" value={coat.type ? titleCase(coat.type) : null} />
        <Fact label="Length" value={coat.length ? titleCase(coat.length) : null} />
        <Fact label="Hypoallergenic" value={breed.hypoallergenic === null ? null : breed.hypoallergenic ? 'Yes' : 'No'} />
        {coat.colors.length > 0 ? (
          <View style={styles.tags}>
            {coat.colors.map(color => (
              <Tag key={color} label={titleCase(color)} />
            ))}
          </View>
        ) : (
          <Fact label="Colours" value={null} />
        )}
      </Card>

      <Card title="Other names">
        {breed.otherNames.length > 0 ? (
          <View style={styles.tags}>
            {breed.otherNames.map(name => (
              <Tag key={name} label={name} />
            ))}
          </View>
        ) : (
          <Text style={[styles.body, { color: colors.textMuted }]}>No other names are listed.</Text>
        )}
      </Card>

      <Card title="Recognised by">
        {breed.recognizedBy.length > 0 ? (
          breed.recognizedBy.map(club => (
            <View key={club} style={styles.club}>
              <Text style={[styles.clubCode, { backgroundColor: colors.primarySoft, color: colors.primary }]}>{club}</Text>
              <Text style={[styles.clubName, { color: colors.text }]}>{KENNEL_CLUBS[club] ?? club}</Text>
            </View>
          ))
        ) : (
          <Text style={[styles.body, { color: colors.textMuted }]}>No kennel club recognition is listed.</Text>
        )}
      </Card>

      {breed.sources.length > 0 ? (
        <Card title="Sources">
          {breed.sources.map(source => (
            <LinkText key={source.url} label={source.title ?? source.url} url={source.url} />
          ))}
        </Card>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: 16, marginBottom: 12 },
  cardTitle: { fontSize: 17, fontWeight: '700', marginBottom: 10 },
  body: { fontSize: 15, lineHeight: 22 },
  fact: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  factLabel: { fontSize: 14, marginRight: 12 },
  factValue: { fontSize: 14, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  pair: { flexDirection: 'row', marginTop: 6, columnGap: 24 },
  half: { flex: 1 },
  sex: { fontSize: 14, fontWeight: '700', marginBottom: 2 },
  note: { fontSize: 13, marginTop: 6 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 },
  club: { flexDirection: 'row', alignItems: 'center', paddingVertical: 5 },
  clubCode: {
    fontSize: 12,
    fontWeight: '700',
    width: 54,
    textAlign: 'center',
    paddingVertical: 4,
    borderRadius: radius.sm,
    overflow: 'hidden',
    marginRight: 10,
  },
  clubName: { fontSize: 14, flex: 1 },
  link: { minHeight: 44, justifyContent: 'center' },
  linkText: { fontSize: 14, fontWeight: '600' },
});
