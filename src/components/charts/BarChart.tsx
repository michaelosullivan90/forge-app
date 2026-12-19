/**
 * Single-series bar chart built from plain Views (no chart library needed).
 * Optional "target" per bar is drawn as a recessive track behind the bar
 * (e.g. planned vs completed sessions). Tap a bar to see its value.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, spacing } from '@/theme/tokens';
import { Text } from '../ui/Text';

export interface BarDatum {
  key: string;
  label: string;
  value: number;
  target?: number;
  /** Visually emphasise (e.g. current week). */
  current?: boolean;
}

interface Props {
  data: BarDatum[];
  height?: number;
  format: (d: BarDatum) => string;
  accessibilityLabel: string;
  color?: string;
}

export function BarChart({ data, height = 120, format, accessibilityLabel, color = colors.accent }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const max = Math.max(1, ...data.map((d) => Math.max(d.value, d.target ?? 0)));
  const sel = data.find((d) => d.key === selected);

  return (
    <View accessibilityLabel={accessibilityLabel}>
      <View style={styles.readout}>
        <Text variant="small" tone={sel ? 'primary' : 'muted'}>
          {sel ? `${sel.label}: ${format(sel)}` : 'Tap a bar for details'}
        </Text>
      </View>
      <View style={[styles.plot, { height }]}>
        <View style={[styles.baseline]} />
        {data.map((d) => {
          const h = (d.value / max) * height;
          const th = d.target ? (d.target / max) * height : 0;
          const isSel = d.key === selected;
          return (
            <Pressable
              key={d.key}
              style={styles.col}
              onPress={() => setSelected(isSel ? null : d.key)}
              accessibilityRole="button"
              accessibilityLabel={`${d.label}: ${format(d)}`}
              hitSlop={{ top: 8, bottom: 8 }}
            >
              {th > 0 ? <View style={[styles.track, { height: th }]} /> : null}
              <View
                style={[
                  styles.bar,
                  { height: Math.max(d.value > 0 ? 3 : 0, h), backgroundColor: color, opacity: selected && !isSel ? 0.45 : d.current || !data.some((x) => x.current) ? 1 : 0.75 },
                ]}
              />
            </Pressable>
          );
        })}
      </View>
      <View style={styles.labels}>
        {data.map((d) => (
          <Text key={d.key} variant="caption" tone={d.current ? 'primary' : 'muted'} style={styles.label} numberOfLines={1}>
            {d.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  readout: { minHeight: 22, marginBottom: spacing.xs },
  plot: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  baseline: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 1, backgroundColor: colors.border },
  col: { flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  track: {
    position: 'absolute',
    bottom: 0,
    width: '70%',
    maxWidth: 22,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomWidth: 0,
  },
  bar: { width: '70%', maxWidth: 22, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  labels: { flexDirection: 'row', gap: 2, marginTop: spacing.xs },
  label: { flex: 1, textAlign: 'center' },
});
