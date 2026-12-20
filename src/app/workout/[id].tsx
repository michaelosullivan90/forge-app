/**
 * Workout: the whole session on one screen.
 *
 * Every exercise is listed; open any of them, in any order, and log each set
 * (kg × reps, with last time's numbers as grey suggestions) or tick it off.
 * Ticking a set starts its rest timer. Running on a shared day opens the run
 * tracker. Progress is saved as you go, so the session can be resumed, and it
 * is recorded once, keyed by the planned session.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, TextInput, Vibration, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { Card, EmptyState, Notice, ProgressBar, Row, SectionHeader } from '@/components/ui/primitives';
import { formatKm } from '@/engine/gps';
import { stepsWithRunTracker } from '@/engine/runPlan';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { TESTS_BY_ID } from '@/data/tests';
import { getSessionById } from '@/engine/programme';
import { buildSteps, countWork, type WorkoutStep } from '@/engine/workout';
import { groupProgress, groupSteps, sectionsOf, type LogGroup } from '@/engine/sessionLog';
import { RunRecordCard } from '@/components/run/RunRecordCard';
import { VideoLink } from '@/components/session/SessionViews';
import { entryFromInputs, formatSet, previousSets, recommendSet, type Recommendation, type SessionSets, type SetEntry } from '@/engine/setLog';
import type { Session } from '@/types';
import { useStore } from '@/state/AppStore';
import { colors, radius, spacing } from '@/theme/tokens';
import { formatDuration } from '@/utils/date';

type Phase = 'log' | 'feedback' | 'done';

const RPE_LABELS: Record<number, string> = {
  1: 'Very easy', 2: 'Easy', 3: 'Moderate', 4: 'Somewhat hard', 5: 'Hard',
  6: 'Hard+', 7: 'Very hard', 8: 'Very hard+', 9: 'Near maximal', 10: 'Maximal',
};

/** Light grey for suggested values, so they read as hints until the player types. */
const HINT = '#8A9096';

/** Wall clock, read only from event handlers and timers. */
const nowMs = () => Date.now();

interface Countdown {
  label: string;
  endAt: number;
  /** A timed item (e.g. a hold) is ticked off when its timer ends. */
  completeStep?: number;
}

export default function WorkoutScreen() {
  useKeepAwake();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile, programme, activeWorkout, setActiveWorkout, completions, completeSession, today, pendingRuns } = useStore();

  const session = profile && programme && id ? getSessionById(programme, profile, id) : null;
  // Running on a shared day is one item that opens the run tracker.
  const steps = useMemo(() => (session ? stepsWithRunTracker(session, buildSteps(session)) : []), [session]);
  const groups = useMemo(() => groupSteps(steps), [steps]);
  const plannedId = session?.variantOf ?? session?.id ?? '';
  const existingCompletion = plannedId ? completions[plannedId] : undefined;
  const resumable = activeWorkout && activeWorkout.sessionId === id ? activeWorkout : null;
  const pendingRun = plannedId ? pendingRuns[plannedId] : undefined;

  const [phase, setPhase] = useState<Phase>(existingCompletion ? 'done' : 'log');
  const [completed, setCompleted] = useState<number[]>(() => (resumable?.completedSteps ?? []).filter((i) => i < steps.length));
  const [sets, setSets] = useState<SessionSets>(() => resumable?.sets ?? {});
  const [startedAt] = useState<string>(() => resumable?.startedAt ?? new Date().toISOString());
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [cuesFor, setCuesFor] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<Countdown | null>(null);
  const [now, setNow] = useState(0);
  const [leaveOpen, setLeaveOpen] = useState(false);

  // Feedback form
  const [rpe, setRpe] = useState<number | null>(null);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  /** Saves progress so the session can be resumed after leaving the app. */
  const persist = (done: number[], loggedSets: SessionSets) => {
    if (!session) return;
    setActiveWorkout({
      sessionId: session.id,
      plannedSessionId: plannedId,
      startedAt,
      stepIndex: 0,
      completedSteps: done,
      skippedSteps: [],
      sets: loggedSets,
    });
  };

  const setDone = (index: number, on: boolean, loggedSets: SessionSets = sets) => {
    const next = on ? [...new Set([...completed, index])].sort((a, b) => a - b) : completed.filter((i) => i !== index);
    setCompleted(next);
    persist(next, loggedSets);
    return next;
  };

  /** Starts the rest / hold timer for this many seconds. */
  const startCountdown = (label: string, seconds: number, completeStep?: number) => {
    const t = nowMs();
    setNow(t);
    setCountdown({ label, endAt: t + seconds * 1000, completeStep });
  };

  // Rest / hold timer: buzz when it ends, and tick off a timed item.
  useEffect(() => {
    if (!countdown) return;
    const iv = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= countdown.endAt) {
        Vibration.vibrate([0, 250, 120, 250]);
        if (countdown.completeStep !== undefined) {
          setCompleted((prev) => (prev.includes(countdown.completeStep!) ? prev : [...prev, countdown.completeStep!].sort((a, b) => a - b)));
        }
        setCountdown(null);
      }
    }, 250);
    return () => clearInterval(iv);
  }, [countdown]);

  // Android hardware back → confirm instead of silently leaving.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (phase === 'log' && completed.length > 0) {
        setLeaveOpen(true);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [phase, completed.length]);

  const exit = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!session || !profile) {
    return (
      <Screen title="Workout" backIcon="close">
        <EmptyState icon="alert-circle-outline" title="Workout not found" message="This session is no longer in your programme." actionLabel="Back to Today" onAction={() => router.replace('/')} />
      </Screen>
    );
  }

  const workTotal = steps.filter((s) => !s.isRest).length;
  const workDone = countWork(steps, completed);

  const finishWorkout = () => {
    if (saving || rpe === null) return;
    setSaving(true);
    const minutes = Math.max(1, Math.round((Date.now() - new Date(startedAt).getTime()) / 60000));
    const ok = completeSession({
      sessionId: session.id,
      plannedSessionId: plannedId,
      completedAt: new Date().toISOString(),
      date: today,
      rpe,
      durationMin: Math.min(minutes, 240),
      stepsCompleted: workDone,
      stepsSkipped: Math.max(0, workTotal - workDone),
      notes: notes.trim(),
      sets: Object.keys(sets).length ? sets : undefined,
    });
    if (!ok) setSaveError('This session was already recorded, so it wasn’t saved again.');
    setPhase('done');
  };

  const testsInSession = [...new Set(steps.filter((s) => s.testId).map((s) => s.testId!))];
  const skippedWork = Math.max(0, workTotal - workDone);

  // ---------- Done ----------
  if (phase === 'done') {
    const c = completions[plannedId];
    return (
      <Screen title="Session complete" backIcon="close" onBack={exit} footer={<Button label="Back to Today" size="lg" onPress={() => router.replace('/')} />}>
        <View style={{ alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl }}>
          <View style={styles.doneBadge}>
            <Ionicons name="checkmark" size={44} color={colors.onAccent} />
          </View>
          <Text variant="h1" center>
            {session.title}
          </Text>
          {c ? (
            <Text variant="body" tone="secondary" center>
              Effort {c.rpe}/10 · {c.durationMin} min · {c.stepsCompleted} steps done{c.stepsSkipped ? `, ${c.stepsSkipped} skipped` : ''}
            </Text>
          ) : null}
        </View>
        {saveError ? <Notice tone="info">{saveError}</Notice> : null}
        {c?.run ? <RunRecordCard run={c.run} /> : null}
        {c?.sets ? <LoggedSetsCard sets={c.sets} session={session} /> : null}
        {c ? (
          <Notice
            tone={c.rpe > session.targetRpe[1] + 1 ? 'warning' : 'accent'}
            title={`You rated ${c.rpe}/10 · intended ${session.targetRpe[0]}–${session.targetRpe[1]}`}
            icon="speedometer-outline"
          >
            {c.rpe > session.targetRpe[1] + 1
              ? 'Harder than intended. One hard day is normal; if it keeps happening, FORGE will suggest holding your progression.'
              : c.rpe < session.targetRpe[0] - 1
                ? 'Easier than intended. If this continues, you may be ready to add a little load within the reps-in-reserve targets.'
                : 'Right on target.'}
          </Notice>
        ) : null}
        {testsInSession.length > 0 ? (
          <>
            <SectionHeader title="Record your test results" />
            {testsInSession.map((tid) => (
              <Card key={tid} onPress={() => router.push({ pathname: '/test/[id]', params: { id: tid } })} accessibilityLabel={`Record ${TESTS_BY_ID[tid]?.name}`}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text variant="bodyStrong">{TESTS_BY_ID[tid]?.name}</Text>
                  <Ionicons name="add-circle" size={24} color={colors.accent} />
                </Row>
              </Card>
            ))}
          </>
        ) : null}
        <Notice tone="accent" title="Recovery starts now" icon="leaf">
          Refuel with protein and carbohydrate, rehydrate, and prioritise sleep tonight.
        </Notice>
      </Screen>
    );
  }

  // ---------- Feedback ----------
  if (phase === 'feedback') {
    return (
      <Screen
        title="How was it?"
        onBack={() => setPhase('log')}
        footer={<Button label="Save session" size="lg" icon="checkmark" disabled={rpe === null} loading={saving} onPress={finishWorkout} />}
      >
        <Text variant="h1">Rate the whole session</Text>
        <Text variant="body" tone="secondary">
          How hard was it overall, from 1 (very easy) to 10 (maximal)? This helps track your training load.
        </Text>
        <View style={styles.rpeGrid} accessibilityRole="radiogroup" accessibilityLabel="Session effort">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((v) => (
            <Pressable
              key={v}
              onPress={() => setRpe(v)}
              accessibilityRole="radio"
              accessibilityState={{ selected: rpe === v }}
              accessibilityLabel={`${v}, ${RPE_LABELS[v]}`}
              style={[styles.rpeCell, rpe === v && styles.rpeSelected]}
            >
              <Text variant="h3" style={{ color: rpe === v ? colors.onAccent : colors.text }}>
                {v}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text variant="bodyStrong" tone={rpe ? 'accent' : 'muted'}>
          {rpe ? RPE_LABELS[rpe] : 'Select a number'}
        </Text>
        {pendingRun ? (
          <Notice tone="accent" title="Your run is saved with this session" icon="navigate">
            {`${formatKm(pendingRun.distanceM)} in ${formatDuration(pendingRun.activeSec)}.`}
          </Notice>
        ) : null}
        {skippedWork > 0 ? <Notice tone="info">{`You skipped ${skippedWork} of ${workTotal} steps. That's fine — the session still counts.`}</Notice> : null}
        <Text variant="label" tone="secondary">
          Notes (optional)
        </Text>
        <TextInput
          value={notes}
          onChangeText={setNotes}
          placeholder="How did your legs feel? Anything to remember?"
          placeholderTextColor={colors.textMuted}
          style={styles.input}
          multiline
          maxLength={300}
          accessibilityLabel="Session notes"
        />
      </Screen>
    );
  }

  // ---------- Log: the whole session ----------
  const remaining = countdown ? Math.max(0, countdown.endAt - now) : 0;
  const lastSets = (key: string) => previousSets(completions, key, plannedId)?.sets ?? null;

  /** Ticks a gym set: logs kg × reps (blank boxes take the grey suggestion) and starts the rest. */
  const tickSet = (g: LogGroup, index: number, entry: SetEntry) => {
    const st = steps[index];
    if (!st.log) return;
    const { key, setIndex } = st.log;
    const row = [...(sets[key] ?? [])];
    while (row.length < setIndex) row.push({ weightKg: null, reps: null });
    row[setIndex] = entry;
    const nextSets = { ...sets, [key]: row };
    setSets(nextSets);
    const next = setDone(index, true, nextSets);
    const rest = g.restAfter[index];
    if (rest && next.length < workTotal) startCountdown('Rest', rest);
  };

  const tickItem = (g: LogGroup, index: number) => {
    const on = !completed.includes(index);
    setDone(index, on);
    const rest = g.restAfter[index];
    if (on && rest) startCountdown('Rest', rest);
  };

  return (
    <Screen
      title={session.title}
      backIcon="close"
      onBack={() => (completed.length > 0 ? setLeaveOpen(true) : exit())}
      footer={
        <>
          {countdown ? (
            <View style={styles.timerBar} accessibilityLiveRegion="polite">
              <Ionicons name="timer-outline" size={20} color={colors.info} />
              <Text variant="bodyStrong" style={{ flex: 1, color: colors.info }}>{`${countdown.label} ${formatDuration(Math.ceil(remaining / 1000))}`}</Text>
              <Pressable onPress={() => setCountdown({ ...countdown, endAt: countdown.endAt + 15000 })} accessibilityRole="button" style={styles.timerBtn}>
                <Text variant="smallStrong">+15 s</Text>
              </Pressable>
              <Pressable onPress={() => setCountdown(null)} accessibilityRole="button" style={styles.timerBtn}>
                <Text variant="smallStrong">Skip</Text>
              </Pressable>
            </View>
          ) : null}
          <Button label={workDone >= workTotal ? 'Finish session' : `Finish session (${workDone}/${workTotal})`} size="lg" icon="checkmark" variant={workDone > 0 ? 'primary' : 'secondary'} onPress={() => setPhase('feedback')} />
        </>
      }
    >
      <View style={{ gap: spacing.xs }}>
        <ProgressBar value={workDone / Math.max(1, workTotal)} accessibilityLabel={`${workDone} of ${workTotal} done`} />
        <Text variant="caption" tone="muted">
          Tap any exercise to log it — any order you like. Blank boxes save the grey suggestion.
        </Text>
      </View>

      {sectionsOf(groups).map((sec) => (
        <View key={sec.title} style={{ gap: spacing.sm }}>
          <SectionHeader title={sec.title} />
          {sec.groups.map((g) => {
            const first = steps[g.steps[0]];
            const { done, total } = groupProgress(g, completed);
            const open = openKey === g.key;

            // Single items (warm-up drills, cool-down, one-off tasks): a simple tick row.
            if (!g.logged && !g.tracker && total === 1) {
              return (
                <ItemRow
                  key={g.key}
                  step={first}
                  title={first.title}
                  done={done === 1}
                  onToggle={() => tickItem(g, g.steps[0])}
                  onTimer={first.timer?.mode === 'countdown' ? () => startCountdown(first.title, (first.timer as { seconds: number }).seconds, g.steps[0]) : undefined}
                  test={g.testId}
                />
              );
            }

            const logged = g.logged && first.log ? sets[first.log.key] ?? [] : [];
            const summary = g.logged
              ? logged.filter((e) => e && (e.weightKg !== null || e.reps !== null)).map(formatSet).join(' · ')
              : '';
            return (
              <View key={g.key} style={[styles.group, done === total && styles.groupDone]}>
                <Pressable onPress={() => setOpenKey(open ? null : g.key)} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${g.title}, ${done} of ${total} done`} style={styles.groupHead}>
                  <Progress done={done} total={total} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="bodyStrong">{g.tracker ? `Running · ${g.title}` : g.title}</Text>
                    <Text variant="caption" tone="muted" numberOfLines={1}>
                      {g.tracker ? (pendingRun ? `Run saved · ${formatKm(pendingRun.distanceM)}` : 'Opens the run tracker') : summary || `${total} ${g.kind === 'set' ? 'sets' : 'parts'} · ${shortSpec(first)}`}
                    </Text>
                  </View>
                  <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textMuted} />
                </Pressable>

                {open && g.tracker ? (
                  <View style={styles.groupBody}>
                    {pendingRun ? (
                      <Text variant="small" tone="secondary">{`Run saved: ${formatKm(pendingRun.distanceM)} in ${formatDuration(pendingRun.activeSec)}${pendingRun.reps?.length ? ` · ${pendingRun.reps.filter((x) => x.hit).length}/${pendingRun.reps.length} reps on target` : ''}.`}</Text>
                    ) : (
                      <Text variant="small" tone="secondary">
                        Live distance, pace, speed and every rep. It brings you back here when you finish.
                      </Text>
                    )}
                    <Button label={pendingRun ? 'Track it again' : 'Open run tracker'} variant={pendingRun ? 'secondary' : 'primary'} icon="navigate" onPress={() => router.push({ pathname: '/run/[id]', params: { id: session.id } })} />
                    <Button label={done ? 'Marked done' : 'Mark running done'} variant="ghost" icon={done ? 'checkmark-circle' : 'ellipse-outline'} onPress={() => tickItem(g, g.steps[0])} />
                  </View>
                ) : null}

                {open && !g.tracker ? (
                  <View style={styles.groupBody}>
                    {first.detail ? (
                      <Text variant="caption" tone="secondary">
                        {first.detail}
                      </Text>
                    ) : null}
                    {g.steps.map((idx) => {
                      const st = steps[idx];
                      const isDone = completed.includes(idx);
                      if (st.log) {
                        const rec = recommendSet(st.log, st.log.setIndex, lastSets(st.log.key), sets[st.log.key]);
                        return (
                          <SetRow
                            key={idx}
                            label={setLabel(st)}
                            rec={rec}
                            bodyweight={st.log.bodyweight}
                            logged={sets[st.log.key]?.[st.log.setIndex]}
                            done={isDone}
                            onTick={(entry) => tickSet(g, idx, entry)}
                            onUntick={() => setDone(idx, false)}
                          />
                        );
                      }
                      return (
                        <ItemRow
                          key={idx}
                          step={st}
                          title={st.subtitle}
                          done={isDone}
                          compact
                          onToggle={() => tickItem(g, idx)}
                          onTimer={st.timer?.mode === 'countdown' ? () => startCountdown(st.title, (st.timer as { seconds: number }).seconds, idx) : undefined}
                        />
                      );
                    })}
                    <Row style={{ justifyContent: 'space-between' }}>
                      {first.cues.length ? (
                        <Pressable onPress={() => setCuesFor(cuesFor === g.key ? null : g.key)} accessibilityRole="button" style={{ paddingVertical: spacing.xs }}>
                          <Text variant="small" tone="muted">
                            {cuesFor === g.key ? 'Hide coaching cues' : 'Coaching cues'}
                          </Text>
                        </Pressable>
                      ) : (
                        <View />
                      )}
                      {g.kind === 'set' ? <VideoLink name={g.title} /> : null}
                    </Row>
                    {cuesFor === g.key
                      ? first.cues.map((c) => (
                          <Text key={c} variant="small" tone="secondary">
                            • {c}
                          </Text>
                        ))
                      : null}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      ))}

      <Notice tone="warning">Stop if you feel sharp or worsening pain, dizziness or chest discomfort.</Notice>

      <ConfirmModal
        visible={leaveOpen}
        title="Leave workout?"
        message="Your progress is saved — you can carry on from the Today screen."
        onDismiss={() => setLeaveOpen(false)}
        actions={[
          { label: 'Keep going', variant: 'primary', onPress: () => setLeaveOpen(false) },
          { label: 'Save & leave', variant: 'secondary', onPress: () => { setLeaveOpen(false); exit(); } },
          {
            label: 'Discard workout',
            variant: 'danger',
            onPress: () => {
              setLeaveOpen(false);
              setActiveWorkout(null);
              exit();
            },
          },
        ]}
      />
    </Screen>
  );
}

/** "Set 2" (or "A1 · Set 2") from the step subtitle. */
function setLabel(st: WorkoutStep): string {
  const parts = st.subtitle.split(' · ');
  const set = parts.find((p) => /^Set \d+/.test(p));
  return set ? set.replace(/ of \d+$/, '') : parts[0];
}

/** Reps / time part of a step subtitle, e.g. "6–8" or "8 each side". */
function shortSpec(st: WorkoutStep): string {
  const parts = st.subtitle.split(' · ');
  return parts[parts.length - 1];
}

function Progress({ done, total }: { done: number; total: number }) {
  if (done >= total) return <Ionicons name="checkmark-circle" size={28} color={colors.accent} />;
  return (
    <View style={[styles.ring, done > 0 && { borderColor: colors.accent }]}>
      <Text variant="caption" style={{ color: done > 0 ? colors.accent : colors.textMuted, fontWeight: '700' }}>{`${done}/${total}`}</Text>
    </View>
  );
}

function ItemRow({ step, title, done, compact, onToggle, onTimer, test }: { step: WorkoutStep; title: string; done: boolean; compact?: boolean; onToggle: () => void; onTimer?: () => void; test?: string }) {
  return (
    <View style={[styles.item, compact && styles.itemCompact, done && styles.groupDone]}>
      <Pressable onPress={onToggle} accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={title} hitSlop={6} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 }}>
        <Ionicons name={done ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={done ? colors.accent : colors.textMuted} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant={compact ? 'small' : 'bodyStrong'} style={done ? { color: colors.textMuted } : undefined}>
            {title}
          </Text>
          {!compact && step.subtitle && step.subtitle !== 'Tap Done when finished' ? (
            <Text variant="caption" tone="muted">
              {step.subtitle.replace(/^Set 1 of 1 · /, '')}
            </Text>
          ) : null}
          {!compact && step.detail ? (
            <Text variant="caption" tone="muted" numberOfLines={2}>
              {step.detail}
            </Text>
          ) : null}
        </View>
      </Pressable>
      {onTimer && !done ? (
        <Pressable onPress={onTimer} accessibilityRole="button" accessibilityLabel={`Start timer for ${title}`} style={styles.timerBtn}>
          <Ionicons name="play" size={14} color={colors.text} />
        </Pressable>
      ) : null}
      {test ? (
        <Pressable onPress={() => router.push({ pathname: '/test/[id]', params: { id: test } })} accessibilityRole="link" style={styles.timerBtn}>
          <Text variant="smallStrong">Record</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** One gym set: kg × reps boxes with grey suggestions, and a tick that logs it. */
function SetRow({ label, rec, bodyweight, logged, done, onTick, onUntick }: { label: string; rec: Recommendation; bodyweight: boolean; logged?: SetEntry; done: boolean; onTick: (e: SetEntry) => void; onUntick: () => void }) {
  const [w, setW] = useState(logged?.weightKg != null ? String(logged.weightKg) : '');
  const [r, setR] = useState(logged?.reps != null ? String(logged.reps) : '');
  const weightHint = rec.weightKg !== null ? String(Number(rec.weightKg.toFixed(2))) : bodyweight ? 'BW' : 'kg';
  const repsHint = rec.reps !== null ? String(rec.reps) : 'reps';
  return (
    <View style={{ gap: 2 }}>
      <View style={[styles.setRow, done && styles.setDone]}>
        <Text variant="smallStrong" style={{ width: 48 }} tone={done ? 'accent' : 'secondary'}>
          {label}
        </Text>
        <TextInput
          value={w}
          onChangeText={setW}
          placeholder={weightHint}
          placeholderTextColor={HINT}
          keyboardType="decimal-pad"
          returnKeyType="done"
          style={styles.box}
          accessibilityLabel={`${bodyweight ? 'Added kilograms' : 'Kilograms'} for ${label}. Suggested ${weightHint}`}
          maxLength={6}
        />
        <Text variant="caption" tone="muted">
          {bodyweight ? '+kg ×' : 'kg ×'}
        </Text>
        <TextInput
          value={r}
          onChangeText={setR}
          placeholder={repsHint}
          placeholderTextColor={HINT}
          keyboardType="number-pad"
          returnKeyType="done"
          style={styles.box}
          accessibilityLabel={`Reps for ${label}. Suggested ${repsHint}`}
          maxLength={3}
        />
        <Pressable
          onPress={() => (done ? onUntick() : onTick(entryFromInputs(w, r, rec)))}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: done }}
          accessibilityLabel={`${label} done`}
          hitSlop={6}
          style={[styles.tick, done && styles.tickOn]}
        >
          <Ionicons name="checkmark" size={22} color={done ? colors.onAccent : colors.textMuted} />
        </Pressable>
      </View>
      {!done ? (
        <Text variant="caption" tone="muted" style={{ paddingLeft: 56 }}>
          {rec.last ? `Last time ${formatSet(rec.last)} · ${rec.reason}` : rec.reason}
        </Text>
      ) : null}
    </View>
  );
}

function LoggedSetsCard({ sets, session }: { sets: SessionSets; session: Session }) {
  const names = new Map<string, string>();
  for (const b of session.blocks) for (const it of b.items) if ('log' in it && it.log) names.set(it.log.key, it.name);
  const rows = Object.entries(sets).filter(([, list]) => list.some((e) => e.weightKg !== null || e.reps !== null));
  if (rows.length === 0) return null;
  return (
    <Card>
      <Text variant="label" tone="accent">
        Sets logged
      </Text>
      {rows.map(([key, list]) => (
        <View key={key} style={{ gap: 2, marginTop: spacing.sm }}>
          <Text variant="bodyStrong">{names.get(key) ?? key}</Text>
          <Text variant="caption" tone="secondary">
            {list.map((e, i) => `Set ${i + 1}: ${formatSet(e)}`).join(' · ')}
          </Text>
        </View>
      ))}
      <Text variant="caption" tone="muted" style={{ marginTop: spacing.sm }}>
        Next time, the grey suggestions build from these numbers.
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  group: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  groupDone: { borderColor: colors.accentBorder },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  groupBody: { gap: spacing.sm, paddingHorizontal: spacing.md, paddingBottom: spacing.md },
  ring: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  itemCompact: { padding: spacing.sm, backgroundColor: colors.bg },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  setDone: { opacity: 0.85 },
  box: { flex: 1, flexBasis: 0, minWidth: 0, width: 0, height: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.bg, color: colors.text, fontSize: 20, fontWeight: '800', textAlign: 'center' },
  tick: { width: 48, height: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  tickOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  timerBar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: 'rgba(141,184,232,0.10)', borderWidth: 1, borderColor: 'rgba(141,184,232,0.35)' },
  timerBtn: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  doneBadge: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  rpeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  rpeCell: {
    width: '18%',
    flexGrow: 1,
    height: 56,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rpeSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.lg,
    color: colors.text,
    fontSize: 16,
    minHeight: 90,
    textAlignVertical: 'top',
  },
});
