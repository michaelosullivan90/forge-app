/**
 * kg × reps boxes for one gym set. The grey placeholder is the recommendation
 * from last time; ticking the set with a box left blank logs the grey value.
 */
import { StyleSheet, TextInput, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { formatSet, type Recommendation } from '@/engine/setLog';
import { colors, radius, spacing } from '@/theme/tokens';

interface Props {
  rec: Recommendation;
  bodyweight: boolean;
  weightText: string;
  repsText: string;
  onWeight: (t: string) => void;
  onReps: (t: string) => void;
  setLabel: string;
}

/** Light grey for the suggested values, so they read as hints until the player types. */
const HINT = '#8A9096';

export function SetLogger({ rec, bodyweight, weightText, repsText, onWeight, onReps, setLabel }: Props) {
  const weightHint = rec.weightKg !== null ? String(Number(rec.weightKg.toFixed(2))) : bodyweight ? 'BW' : 'kg';
  const repsHint = rec.reps !== null ? String(rec.reps) : 'reps';
  return (
    <View style={styles.wrap} accessibilityLabel={`Log ${setLabel}`}>
      <View style={styles.row}>
        <View style={styles.field}>
          <Text variant="caption" tone="muted">
            {bodyweight ? 'ADDED KG' : 'WEIGHT (KG)'}
          </Text>
          <TextInput
            value={weightText}
            onChangeText={onWeight}
            placeholder={weightHint}
            placeholderTextColor={HINT}
            keyboardType="decimal-pad"
            returnKeyType="done"
            style={styles.input}
            accessibilityLabel={`Weight in kilograms for ${setLabel}. Suggested ${weightHint}`}
            maxLength={6}
          />
        </View>
        <Text variant="h3" tone="muted" style={styles.times}>
          ×
        </Text>
        <View style={styles.field}>
          <Text variant="caption" tone="muted">
            REPS
          </Text>
          <TextInput
            value={repsText}
            onChangeText={onReps}
            placeholder={repsHint}
            placeholderTextColor={HINT}
            keyboardType="number-pad"
            returnKeyType="done"
            style={styles.input}
            accessibilityLabel={`Reps for ${setLabel}. Suggested ${repsHint}`}
            maxLength={3}
          />
        </View>
      </View>
      <Text variant="caption" tone="secondary">
        {rec.last ? `Last time: ${formatSet(rec.last)}. ${rec.reason}` : rec.reason}
      </Text>
      <Text variant="caption" tone="muted">
        Grey = suggested. Leave a box blank and tap Set done to log the suggestion.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  field: { flex: 1, gap: 4 },
  times: { paddingBottom: 12 },
  input: {
    height: 56,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bg,
    color: colors.text,
    fontSize: 26,
    fontWeight: '800',
    textAlign: 'center',
  },
});
