import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme/tokens';
import { Text } from './Text';

interface Props {
  label: string;
  value: number | null;
  onChange: (v: number) => void;
  lowLabel: string;
  highLabel: string;
  /** If true, a high number is the "bad" end (e.g. fatigue) — colours flip. */
  highIsBad?: boolean;
  min?: number;
  max?: number;
}

export function ScaleSelector({ label, value, onChange, lowLabel, highLabel, highIsBad, min = 1, max = 5 }: Props) {
  const values = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  return (
    <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <View style={styles.labelRow}>
        <Text variant="bodyStrong">{label}</Text>
        {value !== null ? (
          <Text variant="smallStrong" tone="accent">
            {value}/{max}
          </Text>
        ) : (
          <Text variant="small" tone="muted">
            Tap to answer
          </Text>
        )}
      </View>
      <View style={styles.row}>
        {values.map((v) => {
          const selected = v === value;
          const isWarn = highIsBad ? v >= max - 1 : v <= min + 1;
          return (
            <Pressable
              key={v}
              onPress={() => onChange(v)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`${label} ${v} of ${max}${v === min ? `, ${lowLabel}` : v === max ? `, ${highLabel}` : ''}`}
              style={({ pressed }) => [
                styles.cell,
                selected && (isWarn ? styles.cellWarn : styles.cellSelected),
                pressed && { opacity: 0.8 },
              ]}
            >
              <Text variant="h3" style={{ color: selected ? colors.onAccent : colors.text }}>
                {v}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.labelRow}>
        <Text variant="caption" tone="muted">
          {lowLabel}
        </Text>
        <Text variant="caption" tone="muted">
          {highLabel}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  row: { flexDirection: 'row', gap: spacing.sm },
  cell: {
    flex: 1,
    height: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  cellWarn: { backgroundColor: colors.warning, borderColor: colors.warning },
});
