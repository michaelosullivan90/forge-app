/**
 * Session builder: create or edit your own gym or running session.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { Card, Notice, Row } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { CORE_SESSIONS } from '@/data/coreSessions';
import { normaliseReps, runLabel, runTarget, validateCustom } from '@/engine/custom';
import { newId, useStore } from '@/state/AppStore';
import { colors, radius, spacing } from '@/theme/tokens';
import type { CustomRun, CustomSession } from '@/types';

/** Suggestions come only from your own session sheets; you can still type any exercise. */
const EXERCISE_NAMES = [...new Set(CORE_SESSIONS.flatMap((s) => s.groups.flatMap((g) => g.exercises.map((e) => e.name))))]
  .filter((n) => !/^warm-up flow/i.test(n))
  .sort();

type ExDraft = { name: string; sets: string; reps: string; rest: string };
type RunDraft = { sets: string; reps: string; mode: 'distance' | 'time'; value: string; recovery: string; setRest: string; pct: string };

const num = (t: string): number | undefined => {
  const n = Number(t.trim().replace(',', '.'));
  return t.trim() !== '' && Number.isFinite(n) ? n : undefined;
};

function Field({ label, value, onChange, width, keyboard = 'number-pad', placeholder }: { label: string; value: string; onChange: (t: string) => void; width?: number; keyboard?: 'number-pad' | 'default'; placeholder?: string }) {
  return (
    <View style={{ gap: 4, flex: width ? undefined : 1, width }}>
      <Text variant="caption" tone="muted">
        {label}
      </Text>
      <TextInput value={value} onChangeText={onChange} keyboardType={keyboard} placeholder={placeholder} placeholderTextColor={colors.textMuted} style={styles.input} accessibilityLabel={label} />
    </View>
  );
}

export default function CustomEditor() {
  const params = useLocalSearchParams<{ id: string; type?: string; week?: string; day?: string }>();
  const { customSessions, saveCustomSession, deleteCustomSession, setDayChoice, programme } = useStore();
  const existing = customSessions.find((c) => c.id === params.id);
  const [type, setType] = useState<'gym' | 'run'>(existing?.type ?? (params.type === 'run' ? 'run' : 'gym'));
  const [name, setName] = useState(existing?.name ?? '');
  const [exercises, setExercises] = useState<ExDraft[]>(
    existing?.exercises.map((e) => ({ name: e.name, sets: String(e.sets), reps: e.reps, rest: String(e.restSec) })) ?? [{ name: '', sets: '3', reps: '8', rest: '90' }],
  );
  const [runs, setRuns] = useState<RunDraft[]>(
    existing?.runs.map((r) => ({
      sets: String(r.sets),
      reps: String(r.reps),
      mode: r.distanceM ? 'distance' : 'time',
      value: String(r.distanceM ?? r.durationSec ?? ''),
      recovery: String(r.recoverySec),
      setRest: String(r.setRecoverySec),
      pct: r.percentMas ? String(r.percentMas) : '',
    })) ?? [{ sets: '1', reps: '6', mode: 'distance', value: '200', recovery: '60', setRest: '180', pct: '' }],
  );
  const [focus, setFocus] = useState<number | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const toRun = (r: RunDraft): CustomRun => ({
    sets: num(r.sets) ?? 0,
    reps: num(r.reps) ?? 0,
    distanceM: r.mode === 'distance' ? num(r.value) : undefined,
    durationSec: r.mode === 'time' ? num(r.value) : undefined,
    recoverySec: num(r.recovery) ?? 0,
    setRecoverySec: num(r.setRest) ?? 0,
    percentMas: num(r.pct),
  });

  const draft: CustomSession = useMemo(
    () => ({
      id: existing?.id ?? '',
      name: name.trim(),
      type,
      exercises: type === 'gym' ? exercises.map((e) => ({ name: e.name.trim(), sets: num(e.sets) ?? 0, reps: normaliseReps(e.reps), restSec: num(e.rest) ?? 0 })) : [],
      runs: type === 'run' ? runs.map(toRun) : [],
      createdAt: existing?.createdAt ?? '',
    }),
    [existing, name, type, exercises, runs],
  );

  const save = () => {
    const problems = validateCustom(draft);
    setErrors(problems);
    if (problems.length) return;
    const cs = { ...draft, id: existing?.id ?? newId('custom'), createdAt: existing?.createdAt ?? new Date().toISOString() };
    saveCustomSession(cs);
    if (params.week && params.day) {
      setDayChoice(Number(params.week), Number(params.day), { kind: 'custom', id: cs.id });
      // Back past the day picker to the week you were editing.
      if (router.canDismiss()) router.dismiss(2);
      else router.navigate('/programme');
    } else router.back();
  };

  const setEx = (i: number, patch: Partial<ExDraft>) => setExercises((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const setRun = (i: number, patch: Partial<RunDraft>) => setRuns((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  return (
    <Screen title={existing ? 'Edit session' : 'New session'} backIcon="close" footer={<Button label={params.week ? 'Save and add to day' : 'Save session'} size="lg" icon="checkmark" onPress={save} />}>
      <TextInput value={name} onChangeText={setName} placeholder="Session name, e.g. Upper pump" placeholderTextColor={colors.textMuted} style={[styles.input, styles.name]} accessibilityLabel="Session name" maxLength={40} />

      {!existing ? (
        <Row>
          {(['gym', 'run'] as const).map((t) => (
            <Pressable key={t} onPress={() => setType(t)} accessibilityRole="radio" accessibilityState={{ selected: type === t }} style={[styles.chip, type === t && styles.chipOn]}>
              <Text variant="smallStrong" tone={type === t ? 'onAccent' : 'secondary'}>
                {t === 'gym' ? 'Gym' : 'Running'}
              </Text>
            </Pressable>
          ))}
        </Row>
      ) : null}

      {type === 'gym'
        ? exercises.map((e, i) => {
            const q = e.name.trim().toLowerCase();
            const matches = focus === i && q.length >= 2 ? EXERCISE_NAMES.filter((n) => n.toLowerCase().includes(q) && n.toLowerCase() !== q).slice(0, 4) : [];
            return (
              <Card key={i}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text variant="label" tone="secondary">{`Exercise ${i + 1}`}</Text>
                  {exercises.length > 1 ? (
                    <Pressable onPress={() => setExercises((xs) => xs.filter((_, j) => j !== i))} accessibilityLabel={`Remove exercise ${i + 1}`} hitSlop={8}>
                      <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                    </Pressable>
                  ) : null}
                </Row>
                <TextInput
                  value={e.name}
                  onChangeText={(t) => setEx(i, { name: t })}
                  onFocus={() => setFocus(i)}
                  placeholder="Exercise, e.g. Goblet squat"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                  accessibilityLabel={`Exercise ${i + 1} name`}
                />
                {matches.map((m) => (
                  <Pressable key={m} onPress={() => { setEx(i, { name: m }); setFocus(null); }} style={styles.suggest} accessibilityRole="button" accessibilityLabel={`Use ${m}`}>
                    <Text variant="small" tone="secondary">{m}</Text>
                  </Pressable>
                ))}
                <Row>
                  <Field label="Sets" value={e.sets} onChange={(t) => setEx(i, { sets: t })} />
                  <Field label="Reps" value={e.reps} onChange={(t) => setEx(i, { reps: t })} keyboard="default" placeholder="8, 6-8, 30 s" />
                  <Field label="Rest (s)" value={e.rest} onChange={(t) => setEx(i, { rest: t })} />
                </Row>
              </Card>
            );
          })
        : runs.map((r, i) => {
            const run = toRun(r);
            const target = runTarget(run, programme?.mas ?? null);
            return (
              <Card key={i}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text variant="label" tone="secondary">{run.reps && (run.distanceM || run.durationSec) ? runLabel(run) : `Run ${i + 1}`}</Text>
                  {runs.length > 1 ? (
                    <Pressable onPress={() => setRuns((xs) => xs.filter((_, j) => j !== i))} accessibilityLabel={`Remove run ${i + 1}`} hitSlop={8}>
                      <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                    </Pressable>
                  ) : null}
                </Row>
                <Row>
                  {(['distance', 'time'] as const).map((m) => (
                    <Pressable key={m} onPress={() => setRun(i, { mode: m, value: m === 'distance' ? '200' : '30' })} accessibilityRole="radio" accessibilityState={{ selected: r.mode === m }} style={[styles.chip, r.mode === m && styles.chipOn]}>
                      <Text variant="caption" tone={r.mode === m ? 'onAccent' : 'secondary'}>
                        {m === 'distance' ? 'Distance' : 'Time'}
                      </Text>
                    </Pressable>
                  ))}
                </Row>
                <Row>
                  <Field label="Reps" value={r.reps} onChange={(t) => setRun(i, { reps: t })} />
                  <Field label={r.mode === 'distance' ? 'Metres' : 'Seconds'} value={r.value} onChange={(t) => setRun(i, { value: t })} />
                  <Field label="Recovery (s)" value={r.recovery} onChange={(t) => setRun(i, { recovery: t })} />
                </Row>
                <Row>
                  <Field label="Sets" value={r.sets} onChange={(t) => setRun(i, { sets: t })} />
                  <Field label="Rest between sets (s)" value={r.setRest} onChange={(t) => setRun(i, { setRest: t })} />
                  <Field label="% MAS (optional)" value={r.pct} onChange={(t) => setRun(i, { pct: t })} placeholder="e.g. 110" />
                </Row>
                {target ? (
                  <Text variant="caption" tone="accent">
                    {target.text}
                  </Text>
                ) : run.percentMas && !programme?.mas ? (
                  <Text variant="caption" tone="muted">Do the 1200 m test to turn % MAS into your own target.</Text>
                ) : null}
              </Card>
            );
          })}

      <Button
        label={type === 'gym' ? 'Add exercise' : 'Add run'}
        variant="ghost"
        icon="add"
        onPress={() =>
          type === 'gym'
            ? setExercises((xs) => [...xs, { name: '', sets: '3', reps: '8', rest: '90' }])
            : setRuns((xs) => [...xs, { ...xs[xs.length - 1] }])
        }
      />

      {errors.length ? <Notice tone="warning" title="Check these">{errors.join('\n')}</Notice> : null}

      {existing ? <Button label="Delete session" variant="danger" icon="trash-outline" onPress={() => setConfirmDelete(true)} /> : null}
      <ConfirmModal
        visible={confirmDelete}
        title="Delete this session?"
        message="It’s removed from My sessions and from any days you added it to. Sets you already logged are kept."
        onDismiss={() => setConfirmDelete(false)}
        actions={[
          { label: 'Delete', variant: 'danger', onPress: () => { if (existing) deleteCustomSession(existing.id); setConfirmDelete(false); router.back(); } },
          { label: 'Cancel', variant: 'ghost', onPress: () => setConfirmDelete(false) },
        ]}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.bg, color: colors.text, paddingHorizontal: spacing.md, fontSize: 16 },
  name: { fontSize: 20, fontWeight: '700', minHeight: 56 },
  chip: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  suggest: { paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.sm, backgroundColor: colors.surfaceRaised },
});
