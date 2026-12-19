/** Recorded GPS run summary (completion screen and history). */
import { StyleSheet, View } from 'react-native';

import { Card, Row } from '@/components/ui/primitives';
import { Text } from '@/components/ui/Text';
import { formatElapsed, formatKm, formatPace } from '@/engine/gps';
import { colors, radius, spacing } from '@/theme/tokens';
import type { RunRecord } from '@/types';

export function RunRecordCard({ run }: { run: RunRecord }) {
  return (
    <Card>
      <Text variant="label" tone="accent">
        GPS run
      </Text>
      <View style={styles.grid}>
        <Stat label="Distance" value={formatKm(run.distanceM)} />
        <Stat label="Avg pace" value={formatPace(run.avgPaceSecPerKm)} />
        <Stat label="Run time" value={formatElapsed(run.activeSec * 1000)} />
      </View>
      {run.splits.length > 0 ? (
        <View style={{ gap: 4 }}>
          <Text variant="caption" tone="muted">
            KM SPLITS
          </Text>
          {run.splits.map((sp) => (
            <Row key={sp.km} style={{ justifyContent: 'space-between' }}>
              <Text variant="small" tone="secondary">{`Km ${sp.km}`}</Text>
              <Text variant="smallStrong">{formatPace(sp.sec)}</Text>
            </Row>
          ))}
        </View>
      ) : null}
      {run.untrackedSec > 0 ? (
        <Text variant="caption" tone="warning">
          {`${formatElapsed(run.untrackedSec * 1000)} had no usable GPS and is not counted in the average pace.`}
        </Text>
      ) : null}
      {run.avgPaceSecPerKm === null ? (
        <Text variant="caption" tone="muted">
          Not enough GPS distance to calculate an average pace.
        </Text>
      ) : null}
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label} ${value.replace('/km', 'per kilometre')}`}>
      <Text variant="caption" tone="muted">
        {label.toUpperCase()}
      </Text>
      <Text variant="bodyStrong">{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', gap: spacing.sm },
  stat: { flex: 1, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surfaceRaised, gap: 2 },
});
