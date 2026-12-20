/** Recorded run summary (end of a run, completion screen and history). */
import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { Card, Row } from '@/components/ui/primitives';
import { Text } from '@/components/ui/Text';
import { formatElapsed, formatKm, formatKmh, formatPace, paceSecPerKm } from '@/engine/gps';
import { repSummary } from '@/engine/runPlan';
import { masFrom1200 } from '@/engine/running';
import { formatMas } from '@/engine/targets';
import { colors, radius, spacing } from '@/theme/tokens';
import type { RunRecord } from '@/types';
import { RouteTrace } from './RouteTrace';

const tenths = (sec: number) => `${formatElapsed(Math.floor(sec) * 1000)}.${Math.round((sec % 1) * 10) % 10}`;

export function RunRecordCard({ run, showRoute = true }: { run: RunRecord; showRoute?: boolean }) {
  const avgSpeed = run.trackedSec > 0 && run.distanceM > 0 ? run.distanceM / run.trackedSec : null;
  const tt = run.timeTrial;
  const mas = tt && tt.distanceM >= 1200 ? masFrom1200(tt.sec) : null;
  const reps = run.reps ?? [];
  const judged = repSummary(reps);
  return (
    <Card>
      <Text variant="label" tone="accent">
        {tt ? '1200 m time trial' : 'Run'}
      </Text>

      {tt ? (
        <View style={styles.hero}>
          <Text style={styles.heroValue}>{tenths(tt.sec)}</Text>
          <Text variant="small" tone="secondary">
            {tt.distanceM >= 1200 ? `1200 m · ${formatPace(paceSecPerKm(1200, tt.sec))} · ${formatKmh(1200 / tt.sec)} km/h` : `Stopped at ${tt.distanceM} m`}
          </Text>
          {mas ? (
            <Text variant="bodyStrong" tone="accent">
              {`MAS ${formatMas(mas)}`}
            </Text>
          ) : null}
          {!tt.reliable ? (
            <Text variant="caption" tone="warning" center>
              GPS dropped out or didn’t reach 1200 m — check this time against a stopwatch before you trust it.
            </Text>
          ) : null}
        </View>
      ) : null}

      {run.distanceM > 0 ? (
        <>
          <View style={styles.grid}>
            <Stat label="Distance" value={formatKm(run.distanceM)} />
            <Stat label="Time" value={formatElapsed(run.activeSec * 1000)} />
            <Stat label="Avg pace" value={formatPace(run.avgPaceSecPerKm, false)} unit="/km" />
          </View>
          <View style={styles.grid}>
            <Stat label="Avg speed" value={formatKmh(avgSpeed)} unit="km/h" />
            <Stat label="Max speed" value={formatKmh(run.maxSpeedMps ?? null)} unit="km/h" />
            {judged.judged ? <Stat label="Reps on target" value={`${judged.hit}/${judged.judged}`} /> : null}
          </View>
        </>
      ) : (
        <View style={styles.grid}>
          <Stat label="Time" value={formatElapsed(run.activeSec * 1000)} />
          <Stat label="Reps" value={String(run.reps?.length ?? 0)} />
        </View>
      )}

      {showRoute && run.path && run.path.length > 1 ? <RouteTrace path={run.path} /> : null}

      {tt && tt.splitSec.length > 0 ? (
        <View style={{ gap: 4 }}>
          <Text variant="caption" tone="muted">
            200 M SPLITS
          </Text>
          {tt.splitSec.map((s, i) => (
            <Row key={i} style={{ justifyContent: 'space-between' }}>
              <Text variant="small" tone="secondary">{`${(i + 1) * 200} m`}</Text>
              <Text variant="smallStrong">{`${tenths(s)} · ${formatPace(paceSecPerKm(200, s))}`}</Text>
            </Row>
          ))}
        </View>
      ) : null}

      {reps.length > 0 ? (
        <View style={{ gap: 4 }}>
          <Text variant="caption" tone="muted">
            REPS
          </Text>
          {reps.map((r, i) => (
            <Row key={i} style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
              <Text variant="small" tone="secondary" style={{ flex: 1 }} numberOfLines={1}>
                {r.title}
              </Text>
              <Text variant="smallStrong">
                {r.distanceM !== null ? `${r.distanceM} m` : ''}
                {r.targetM && r.distanceM !== null ? <Text variant="caption" tone="muted">{` / ${r.targetM} m`}</Text> : null}
                {`${r.distanceM !== null ? ' · ' : ''}${tenths(r.sec)}`}
              </Text>
              {r.hit === null ? null : <Ionicons name={r.hit ? 'checkmark-circle' : 'close-circle'} size={18} color={r.hit ? colors.accent : colors.warning} style={{ marginLeft: 6 }} />}
            </Row>
          ))}
        </View>
      ) : null}

      {run.splits.length > 0 && !tt ? (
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
    </Card>
  );
}

function Stat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label} ${value} ${unit === '/km' ? 'per kilometre' : (unit ?? '')}`}>
      <Text variant="caption" tone="muted">
        {label.toUpperCase()}
      </Text>
      <Text variant="bodyStrong">
        {value}
        {unit ? <Text variant="caption" tone="secondary">{` ${unit}`}</Text> : null}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', gap: spacing.sm },
  stat: { flex: 1, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surfaceRaised, gap: 2 },
  hero: { alignItems: 'center', gap: 4, paddingVertical: spacing.sm },
  heroValue: { fontSize: 56, lineHeight: 64, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] },
});
