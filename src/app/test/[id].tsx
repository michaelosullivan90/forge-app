import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { LineChart } from '@/components/charts/LineChart';
import { Button, IconButton } from '@/components/ui/Button';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { Card, Chip, EmptyState, Notice, Row, SectionHeader } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { formatChange, formatTestValue, improvement, TESTS_BY_ID } from '@/data/tests';
import { resultsForTest } from '@/engine/progress';
import { newId, useStore } from '@/state/AppStore';
import { colors, radius, spacing } from '@/theme/tokens';
import { addDays, formatShortDate, parseDuration } from '@/utils/date';

export default function TestDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { testResults, addTestResult, deleteTestResult, today } = useStore();
  const test = id ? TESTS_BY_ID[id] : undefined;
  const [value, setValue] = useState('');
  const [notes, setNotes] = useState('');
  const [date, setDate] = useState(today);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [toDelete, setToDelete] = useState<string | null>(null);

  if (!test) {
    return (
      <Screen title="Test">
        <EmptyState icon="alert-circle-outline" title="Test not found" message="This test isn’t in the library." actionLabel="Open test library" onAction={() => router.replace('/test')} />
      </Screen>
    );
  }

  const results = resultsForTest(testResults, test.id);
  const isTime = test.unit === 'time';

  const parse = (): number | null => {
    if (isTime) return parseDuration(value);
    const n = Number(value.replace(',', '.'));
    return Number.isFinite(n) && n > 0 ? n : null;
  };

  const save = () => {
    const v = parse();
    if (v === null || v <= 0) {
      setError(isTime ? 'Enter a time like 5:12 (minutes:seconds).' : `Enter a positive number in ${test.unit}.`);
      return;
    }
    // Sanity limits to catch typos — not performance judgements.
    const limits: Record<string, number> = { time: 3600, seconds: 120, kg: 500, reps: 100, cm: 400 };
    if (v > limits[test.unit]) {
      setError('That value looks too large — please check it.');
      return;
    }
    addTestResult({ id: newId('test'), testId: test.id, date, value: v, notes: notes.trim(), createdAt: new Date().toISOString() });
    setValue('');
    setNotes('');
    setError(null);
    setSaved(true);
  };

  const latest = results[results.length - 1];
  const prev = results.length > 1 ? results[results.length - 2] : null;

  return (
    <Screen title={test.shortName}>
      <Text variant="h1">{test.name}</Text>
      <Text variant="body" tone="secondary">
        {test.purpose}
      </Text>

      <Card>
        <Text variant="label" tone="secondary">
          Protocol
        </Text>
        {test.protocol.map((p, i) => (
          <Row key={p} gap={spacing.sm} style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
            <Text variant="smallStrong" tone="accent">
              {i + 1}.
            </Text>
            <Text variant="small" tone="secondary" style={{ flex: 1 }}>
              {p}
            </Text>
          </Row>
        ))}
        <Text variant="caption" tone="muted">
          Equipment: {test.equipment}
        </Text>
      </Card>
      {test.caution ? <Notice tone="warning">{test.caution}</Notice> : null}

      <SectionHeader title="Record a result" />
      <Card>
        <Text variant="small" tone="secondary">
          {test.recording}
        </Text>
        <TextInput
          value={value}
          onChangeText={(t) => {
            setValue(t);
            setSaved(false);
            setError(null);
          }}
          placeholder={isTime ? 'm:ss' : test.unit}
          placeholderTextColor={colors.textMuted}
          keyboardType={isTime ? 'numbers-and-punctuation' : 'decimal-pad'}
          style={styles.valueInput}
          accessibilityLabel={`Result in ${isTime ? 'minutes and seconds' : test.unit}`}
          returnKeyType="done"
          onSubmitEditing={save}
        />
        <Text variant="label" tone="secondary">
          Date
        </Text>
        <Row>
          {[
            [today, 'Today'],
            [addDays(today, -1), 'Yesterday'],
            [addDays(today, -2), formatShortDate(addDays(today, -2))],
          ].map(([d, l]) => (
            <Chip key={d} label={l} selected={date === d} onPress={() => setDate(d)} />
          ))}
        </Row>
        <TextInput
          value={notes}
          onChangeText={setNotes}
          placeholder="Notes: surface, conditions, timing method"
          placeholderTextColor={colors.textMuted}
          style={styles.notes}
          maxLength={200}
          accessibilityLabel="Notes"
        />
        {error ? (
          <Text variant="small" tone="danger">
            {error}
          </Text>
        ) : null}
        {saved ? (
          <Row gap={spacing.xs}>
            <Ionicons name="checkmark-circle" size={18} color={colors.accent} />
            <Text variant="small" tone="accent">
              Saved.
            </Text>
          </Row>
        ) : null}
        <Button label="Save result" icon="add" onPress={save} disabled={value.trim() === ''} />
      </Card>

      <SectionHeader title="Your results" />
      {results.length === 0 ? (
        <Card>
          <EmptyState icon="stopwatch-outline" title="No results yet" message="Your first result becomes your baseline." />
        </Card>
      ) : (
        <Card>
          <Row gap={spacing.md} style={{ alignItems: 'flex-end' }}>
            <Text variant="metric">{formatTestValue(test, latest.value)}</Text>
            {prev ? (
              <Text variant="smallStrong" tone={improvement(test, prev.value, latest.value) > 0 ? 'accent' : 'secondary'} style={{ paddingBottom: 6 }}>
                {formatChange(test, prev.value, latest.value)} vs previous
              </Text>
            ) : null}
          </Row>
          <Text variant="caption" tone="muted">
            {test.better === 'lower' ? 'Lower is better' : 'Higher is better'}
          </Text>
          {results.length >= 2 ? (
            <LineChart accessibilityLabel={`${test.name} trend`} points={results.map((r) => ({ key: r.id, label: formatShortDate(r.date), value: r.value }))} format={(v) => formatTestValue(test, v)} />
          ) : null}
          {[...results].reverse().map((r) => (
            <View key={r.id} style={styles.resultRow}>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{formatTestValue(test, r.value)}</Text>
                <Text variant="caption" tone="muted">
                  {formatShortDate(r.date)}
                  {r.notes ? ` · ${r.notes}` : ''}
                </Text>
              </View>
              <IconButton icon="trash-outline" label={`Delete result from ${formatShortDate(r.date)}`} color={colors.textMuted} size={20} onPress={() => setToDelete(r.id)} />
            </View>
          ))}
        </Card>
      )}

      <ConfirmModal
        visible={toDelete !== null}
        title="Delete this result?"
        message="This can’t be undone."
        onDismiss={() => setToDelete(null)}
        actions={[
          { label: 'Delete', variant: 'danger', onPress: () => { if (toDelete) deleteTestResult(toDelete); setToDelete(null); } },
          { label: 'Cancel', variant: 'secondary', onPress: () => setToDelete(null) },
        ]}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  valueInput: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    color: colors.text,
    fontSize: 32,
    fontWeight: '800',
    height: 68,
  },
  notes: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    color: colors.text,
    fontSize: 15,
    minHeight: 48,
  },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: spacing.sm },
});
