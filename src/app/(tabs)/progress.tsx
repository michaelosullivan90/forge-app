import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { BarChart } from '@/components/charts/BarChart';
import { LineChart } from '@/components/charts/LineChart';
import { Button } from '@/components/ui/Button';
import { Badge, Card, EmptyState, Notice, Row, SectionHeader } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { DEMO_TEST_RESULTS, DEMO_WEEKLY } from '@/data/demoData';
import { formatChange, formatTestValue, improvement, TESTS, type FitnessTest } from '@/data/tests';
import { formatKm, formatPace } from '@/engine/gps';
import { getSessionById } from '@/engine/programme';
import { overallAdherence, programmeStatus, resultsForTest, weekStats } from '@/engine/progress';
import { useStore } from '@/state/AppStore';
import { colors, radius, spacing } from '@/theme/tokens';
import type { TestResult } from '@/types';
import { formatShortDate } from '@/utils/date';

export default function ProgressScreen() {
  const { profile, programme, completions, checkIns, testResults, today } = useStore();
  const [demo, setDemo] = useState(false);
  if (!profile || !programme) return null;

  const status = programmeStatus(profile, today);
  const stats = weekStats(profile, programme, completions, today);
  const adherence = overallAdherence(stats);
  const visibleWeeks = status.status === 'not-started' ? [] : stats.filter((w) => w.week <= status.week);

  const weekly = demo
    ? DEMO_WEEKLY.map((w) => ({ ...w, current: false }))
    : visibleWeeks.map((w) => ({ week: w.week, planned: w.planned, completed: w.completed, load: w.load, current: w.week === status.week }));
  const results: TestResult[] = demo ? DEMO_TEST_RESULTS : testResults;
  const testsWithResults = TESTS.filter((t) => results.some((r) => r.testId === t.id));
  const history = Object.values(completions).sort((a, b) => b.completedAt.localeCompare(a.completedAt));

  return (
    <Screen>
      <Text variant="h1">Progress</Text>

      <View style={styles.demoRow}>
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong">Preview with sample data</Text>
          <Text variant="caption" tone="muted">
            Shows invented figures so you can see how charts look. Never mixed with your records.
          </Text>
        </View>
        <Switch
          value={demo}
          onValueChange={setDemo}
          trackColor={{ true: colors.accent, false: colors.surfaceRaised }}
          thumbColor={demo ? colors.onAccent : colors.textSecondary}
          accessibilityLabel="Show sample data"
        />
      </View>
      {demo ? (
        <Notice tone="warning" title="Sample data — not your results">
          Everything below is demonstration data. Turn this off to see your own records.
        </Notice>
      ) : null}

      {/* Summary tiles */}
      {!demo ? (
        <View style={styles.tiles}>
          <Tile label="Adherence" value={adherence.pct === null ? '—' : `${adherence.pct}%`} sub={adherence.due ? `${Math.min(adherence.completed, adherence.due)}/${adherence.due} due sessions` : 'No sessions due yet'} />
          <Tile label="Sessions" value={String(history.length)} sub="completed" />
          <Tile label="Check-ins" value={String(Object.keys(checkIns).length)} sub="logged" />
        </View>
      ) : null}

      <SectionHeader title="Weekly adherence" />
      <Card>
        {demo && <Badge label="Sample data" tone="warning" />}
        {weekly.length > 0 ? (
          <BarChart
            accessibilityLabel="Sessions completed per week"
            data={weekly.map((w) => ({ key: String(w.week), label: String(w.week), value: w.completed, target: w.planned, current: w.current }))}
            format={(d) => `${d.value} of ${d.target} sessions`}
          />
        ) : (
          <EmptyState icon="calendar-outline" title="Nothing yet" message={status.status === 'not-started' ? `Your programme starts ${formatShortDate(profile.startDate)}.` : 'Complete your first session to start tracking.'} />
        )}
        <Text variant="caption" tone="muted">
          Week number below each bar. Bar = completed; outline = planned.
        </Text>
      </Card>

      <SectionHeader title="Training load" />
      <Card>
        {demo && <Badge label="Sample data" tone="warning" />}
        {weekly.some((w) => w.load > 0) ? (
          <BarChart
            accessibilityLabel="Weekly training load"
            data={weekly.map((w) => ({ key: String(w.week), label: String(w.week), value: w.load, current: w.current }))}
            format={(d) => `${Math.round(d.value)} load units`}
          />
        ) : (
          <EmptyState icon="pulse-outline" title="No load recorded" message="Each completed session’s effort × minutes builds this chart." />
        )}
        <Text variant="caption" tone="muted">
          Session load = effort rating (1–10) × minutes. Expect it to drop in unload weeks 4 and 8.
        </Text>
      </Card>

      <SectionHeader title="Fitness & strength tests" action="Record a test" onAction={() => router.push('/test')} />
      {testsWithResults.length === 0 ? (
        <Card>
          <EmptyState icon="stopwatch-outline" title="No test results yet" message="Record your Week 1 baseline: the 1200 m time trial and your 3RM lifts. You’ll compare against your own results — not a universal standard." actionLabel="Record a test" onAction={() => router.push('/test')} />
        </Card>
      ) : (
        testsWithResults.map((t) => <TestCard key={t.id} test={t} results={resultsForTest(results, t.id)} demo={demo} />)
      )}

      {!demo ? (
        <>
          <SectionHeader title="Training history" />
          {history.length === 0 ? (
            <Card>
              <EmptyState icon="barbell-outline" title="No sessions logged" message="Completed workouts appear here with your effort rating." />
            </Card>
          ) : (
            <Card>
              {history.slice(0, 12).map((c, i) => {
                const s = getSessionById(programme, profile, c.sessionId);
                return (
                  <View key={c.plannedSessionId} style={[styles.historyRow, i > 0 && styles.historyBorder]}>
                    <View style={{ flex: 1 }}>
                      <Text variant="smallStrong">{s?.title ?? 'Session'}</Text>
                      <Text variant="caption" tone="muted">
                        {formatShortDate(c.date)} · Week {s?.week ?? '—'} · {c.durationMin} min
                      </Text>
                      {c.run ? (
                        <Text variant="caption" tone="accent">
                          {`GPS: ${formatKm(c.run.distanceM)} · avg ${formatPace(c.run.avgPaceSecPerKm)}`}
                        </Text>
                      ) : null}
                    </View>
                    <Text variant="smallStrong" tone="accent">
                      RPE {c.rpe}
                    </Text>
                  </View>
                );
              })}
            </Card>
          )}
        </>
      ) : null}

      <Button label="Open test library" variant="secondary" icon="stopwatch-outline" onPress={() => router.push('/test')} />
    </Screen>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <View style={styles.tile} accessible accessibilityLabel={`${label}: ${value}, ${sub}`}>
      <Text variant="caption" tone="muted">
        {label.toUpperCase()}
      </Text>
      <Text variant="h1">{value}</Text>
      <Text variant="caption" tone="secondary" numberOfLines={2}>
        {sub}
      </Text>
    </View>
  );
}

function TestCard({ test, results, demo }: { test: FitnessTest; results: TestResult[]; demo: boolean }) {
  const latest = results[results.length - 1];
  const prev = results.length > 1 ? results[results.length - 2] : null;
  const first = results[0];
  const better = prev ? improvement(test, prev.value, latest.value) > 0 : null;
  return (
    <Card onPress={demo ? undefined : () => router.push({ pathname: '/test/[id]', params: { id: test.id } })} accessibilityLabel={`${test.name}, latest ${formatTestValue(test, latest.value)}`}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text variant="bodyStrong">{test.name}</Text>
        {demo ? <Badge label="Sample data" tone="warning" /> : <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />}
      </Row>
      <Row gap={spacing.md} style={{ alignItems: 'flex-end' }}>
        <Text variant="metric">{formatTestValue(test, latest.value)}</Text>
        {prev ? (
          <View style={{ paddingBottom: 6 }}>
            <Badge label={`${formatChange(test, prev.value, latest.value)} vs previous`} tone={better ? 'accent' : 'neutral'} icon={better ? 'trending-up' : 'remove'} />
          </View>
        ) : null}
      </Row>
      <Text variant="caption" tone="muted">
        {formatShortDate(latest.date)} · {test.better === 'lower' ? 'Lower is better' : 'Higher is better'}
        {results.length > 2 ? ` · ${formatChange(test, first.value, latest.value)} since first test` : ''}
      </Text>
      {results.length >= 2 ? (
        <LineChart
          accessibilityLabel={`${test.name} results over time`}
          points={results.map((r) => ({ key: r.id, label: formatShortDate(r.date), value: r.value }))}
          format={(v) => formatTestValue(test, v)}
          height={110}
        />
      ) : (
        <Text variant="small" tone="secondary">
          Retest later to see your trend.
        </Text>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  demoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  tiles: { flexDirection: 'row', gap: spacing.sm },
  tile: {
    flex: 1,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 2,
  },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  historyBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
});
