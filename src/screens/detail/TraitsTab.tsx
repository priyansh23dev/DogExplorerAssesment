import { StyleSheet, Text, View } from 'react-native';
import { Tag } from '../../components/Chip';
import { MeterBar, TraitBar } from '../../components/TraitBar';
import { useTheme } from '../../theme';
import { SCORE_TRAITS, type Breed, type ScoreTrait } from '../../types/domain';
import { titleCase } from '../../utils/format';
import { Card } from './OverviewTab';

const LABELS: Record<ScoreTrait, string> = {
  energy: 'Energy',
  trainability: 'Trainability',
  goodWithChildren: 'Good with children',
  goodWithDogs: 'Good with other dogs',
  goodWithStrangers: 'Good with strangers',
  apartmentFriendly: 'Apartment friendly',
  barking: 'Barking',
  shedding: 'Shedding',
  grooming: 'Grooming needs',
  drooling: 'Drooling',
};

/** The longest daily exercise the API lists for any breed; the meter's full width. */
const EXERCISE_SCALE_MINUTES = 120;

export function TraitsTab({ breed }: { breed: Breed }) {
  const { colors } = useTheme();
  const { traits } = breed;
  const anyScore = SCORE_TRAITS.some(trait => traits[trait] !== null) || traits.exerciseMinutes !== null;

  return (
    <View>
      <Card title="Temperament">
        {traits.temperament.length > 0 ? (
          <View style={styles.tags}>
            {traits.temperament.map(word => (
              <Tag key={word} label={titleCase(word)} />
            ))}
          </View>
        ) : (
          <Text style={[styles.empty, { color: colors.textMuted }]}>No temperament is listed for this breed.</Text>
        )}
      </Card>

      <Card title="Traits">
        {!anyScore ? (
          <Text style={[styles.empty, { color: colors.textMuted }]}>
            The API has no trait ratings for this breed yet.
          </Text>
        ) : null}
        {SCORE_TRAITS.map(trait => (
          <TraitBar key={trait} label={LABELS[trait]} score={traits[trait]} />
        ))}
        <MeterBar
          label="Daily exercise"
          value={traits.exerciseMinutes}
          max={EXERCISE_SCALE_MINUTES}
          unit="min"
        />
        <Text style={[styles.note, { color: colors.textMuted }]}>
          Ratings run from 1 (lowest) to 5 (highest). The exercise bar is drawn against {EXERCISE_SCALE_MINUTES} minutes.
        </Text>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  tags: { flexDirection: 'row', flexWrap: 'wrap' },
  empty: { fontSize: 15, lineHeight: 21, marginBottom: 12 },
  note: { fontSize: 12, lineHeight: 17 },
});
