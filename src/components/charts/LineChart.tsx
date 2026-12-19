/**
 * Single-series line chart (react-native-svg) for test results over time.
 * Tap a point to read its exact value and date.
 */
import { useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';

import { colors, spacing } from '@/theme/tokens';
import { Text } from '../ui/Text';

export interface LinePoint {
  key: string;
  label: string;
  value: number;
}

interface Props {
  points: LinePoint[];
  format: (v: number) => string;
  height?: number;
  accessibilityLabel: string;
  color?: string;
}

const PAD_X = 12;
const PAD_Y = 14;

export function LineChart({ points, format, height = 140, accessibilityLabel, color = colors.accent }: Props) {
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || Math.max(1, Math.abs(max) * 0.1);
  const lo = min - span * 0.15;
  const hi = max + span * 0.15;

  const x = (i: number) => (points.length === 1 ? width / 2 : PAD_X + (i / (points.length - 1)) * (width - PAD_X * 2));
  const y = (v: number) => PAD_Y + (1 - (v - lo) / (hi - lo)) * (height - PAD_Y * 2);
  const sel = selected !== null ? points[selected] : null;

  return (
    <View accessibilityLabel={accessibilityLabel}>
      <View style={styles.readout}>
        <Text variant="small" tone={sel ? 'primary' : 'muted'}>
          {sel ? `${sel.label}: ${format(sel.value)}` : 'Tap a point for details'}
        </Text>
      </View>
      <View style={{ height }} onLayout={onLayout}>
        {width > 0 ? (
          <Svg width={width} height={height}>
            {[0.25, 0.5, 0.75].map((f) => (
              <Line key={f} x1={0} x2={width} y1={height * f} y2={height * f} stroke={colors.border} strokeWidth={1} strokeDasharray="2 4" />
            ))}
            {points.length > 1 ? (
              <Polyline
                points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')}
                fill="none"
                stroke={color}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ) : null}
            {points.map((p, i) => (
              <Circle key={p.key} cx={x(i)} cy={y(p.value)} r={selected === i ? 6 : 4.5} fill={color} stroke={colors.surface} strokeWidth={2} />
            ))}
          </Svg>
        ) : null}
        {/* Large invisible touch targets over each point */}
        {width > 0
          ? points.map((p, i) => (
              <Pressable
                key={p.key}
                onPress={() => setSelected(selected === i ? null : i)}
                accessibilityRole="button"
                accessibilityLabel={`${p.label}: ${format(p.value)}`}
                style={[styles.hit, { left: x(i) - 22, top: y(p.value) - 22 }]}
              />
            ))
          : null}
      </View>
      <View style={styles.axis}>
        <Text variant="caption" tone="muted">
          {points[0]?.label}
        </Text>
        {points.length > 1 ? (
          <Text variant="caption" tone="muted">
            {points[points.length - 1].label}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  readout: { minHeight: 22, marginBottom: spacing.xs },
  hit: { position: 'absolute', width: 44, height: 44 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.xs },
});
