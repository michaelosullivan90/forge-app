/**
 * Guided workout player.
 *
 * - Steps come from engine/workout.ts (warm-up, sets, reps, rests, cool-down).
 * - Timers use wall-clock timestamps, so they stay correct if the phone locks
 *   or the app is backgrounded.
 * - Progress is saved after every step, so a workout can be resumed after the
 *   app is closed.
 * - Completion is keyed by the planned session, so it can only be recorded once.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, TextInput, Vibration, View } from 'react-native';

import { Button, IconButton } from '@/components/ui/Button';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { Badge, Card, EmptyState, Notice, OptionCard, ProgressBar, Row, SectionHeader } from '@/components/ui/primitives';
import { averagePace, formatKm, formatPace } from '@/engine/gps';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { TESTS_BY_ID } from '@/data/tests';
import { getSessionById } from '@/engine/programme';
import {
  addTime,
  buildSteps,
  countdownDone,
  countWork,
  displayMs,
  initialTimer,
  isFinished,
  pauseTimer,
  progressReducer,
  sessionSupportsGps,
  startTimer,
  type ProgressAction,
  type ProgressState,
  type TimerState,
  type WorkoutStep,
} from '@/engine/workout';
import { RunRecordCard } from '@/components/run/RunRecordCard';
import { VideoLink } from '@/components/session/SessionViews';
import { SetLogger } from '@/components/workout/SetLogger';
import { entryFromInputs, formatSet, previousSets, recommendSet, type SessionSets } from '@/engine/setLog';
import type { Session } from '@/types';
import { RunPanel } from '@/components/run/RunPanel';
import { useStore } from '@/state/AppStore';
import { useRunTracker } from '@/state/RunTracker';
import { colors, radius, spacing, type as typeScale } from '@/theme/tokens';
import { formatDuration } from '@/utils/date';

type Phase = 'intro' | 'active' | 'feedback' | 'done';

const RPE_LABELS: Record<number, string> = {
  1: 'Very easy', 2: 'Easy', 3: 'Moderate', 4: 'Somewhat hard', 5: 'Hard',
  6: 'Hard+', 7: 'Very hard', 8: 'Very hard+', 9: 'Near maximal', 10: 'Maximal',
};

export default function WorkoutScreen() {
  useKeepAwake();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile, programme, activeWorkout, setActiveWorkout, completions, completeSession, today } = useStore();
  const tracker = useRunTracker();

  const session = profile && programme && id ? getSessionById(programme, profile, id) : null;
  const steps = useMemo(() => (session ? buildSteps(session) : []), [session]);
  const plannedId = session?.variantOf ?? session?.id ?? '';
  const existingCompletion = plannedId ? completions[plannedId] : undefined;
  const resumable = activeWorkout && activeWorkout.sessionId === id ? activeWorkout : null;

  const [phase, setPhase] = useState<Phase>(existingCompletion ? 'done' : 'intro');
  const [progress, setProgress] = useState<ProgressState>(() => ({
    stepIndex: resumable ? Math.min(resumable.stepIndex, steps.length) : 0,
    completed: resumable?.completedSteps ?? [],
    skipped: resumable?.skippedSteps ?? [],
    totalSteps: steps.length,
  }));
  const step: WorkoutStep | undefined = steps[progress.stepIndex];
  const [timer, setTimer] = useState<TimerState>(() => initialTimer(step?.timer ?? null));
  const [now, setNow] = useState(0);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [startedAt] = useState<string>(() => resumable?.startedAt ?? new Date().toISOString());
  const finishedStepRef = useRef<number | null>(null);

  // GPS: offered only for outdoor running sessions; the athlete chooses.
  const gpsSupported = session ? sessionSupportsGps(session) : false;
  const runIsThisSession = tracker.sessionId === id && (tracker.state.status === 'running' || tracker.state.status === 'paused');
  const [gpsMode, setGpsMode] = useState<'undecided' | 'gps' | 'manual'>(runIsThisSession ? 'gps' : gpsSupported ? 'undecided' : 'manual');
  const [repStartDistance, setRepStartDistance] = useState<number | null>(null);

  // Gym set logging (kg × reps per set), kept with the workout in progress.
  const [sets, setSets] = useState<SessionSets>(() => resumable?.sets ?? {});
  const [weightText, setWeightText] = useState('');
  const [repsText, setRepsText] = useState('');
  const [showCues, setShowCues] = useState(false);

  // Feedback form
  const [rpe, setRpe] = useState<number | null>(null);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  /** Prepares the timer for a step: rests start automatically. */
  const enterStep = useCallback(
    (index: number, loggedSets: SessionSets = sets) => {
      const s = steps[index];
      const t = initialTimer(s?.timer ?? null);
      const ts = Date.now();
      setTimer(s?.isRest ? startTimer(t, s.timer, ts) : t);
      setNow(ts);
      finishedStepRef.current = null;
      setShowCues(false);
      setRepStartDistance(s?.kind === 'run' && tracker.state.status === 'running' ? tracker.state.distanceM : null);
      // Show what was already logged for this set (e.g. after going back), otherwise empty boxes with grey hints.
      const logged = s?.log ? loggedSets[s.log.key]?.[s.log.setIndex] : undefined;
      setWeightText(logged?.weightKg != null ? String(logged.weightKg) : '');
      setRepsText(logged?.reps != null ? String(logged.reps) : '');
    },
    [steps, tracker.state.status, tracker.state.distanceM, sets],
  );

  /** Saves progress so the workout can be resumed after leaving the app. */
  const persist = useCallback(
    (p: ProgressState, loggedSets: SessionSets = sets) => {
      if (!session) return;
      setActiveWorkout({
        sessionId: session.id,
        plannedSessionId: plannedId,
        startedAt,
        stepIndex: p.stepIndex,
        completedSteps: p.completed,
        skippedSteps: p.skipped,
        sets: loggedSets,
      });
    },
    [session, plannedId, startedAt, setActiveWorkout, sets],
  );

  /** Applies a progression action: updates progress, timer and saved state together. */
  const go = useCallback(
    (action: ProgressAction, loggedSets?: SessionSets) => {
      const next = progressReducer(progress, action);
      setProgress(next);
      persist(next, loggedSets);
      if (isFinished(next)) {
        setPhase('feedback');
        // Stop the run clock while the athlete rates the session.
        if (tracker.sessionId === id && tracker.state.status === 'running') tracker.pause();
      } else if (next.stepIndex !== progress.stepIndex) enterStep(next.stepIndex, loggedSets);
    },
    [progress, persist, enterStep, tracker, id],
  );

  const begin = async () => {
    if (gpsMode === 'gps' && session) await tracker.enable(session.id);
    setPhase('active');
    persist(progress);
    if (isFinished(progress)) setPhase('feedback');
    else enterStep(progress.stepIndex);
  };

  // Tick while a timer runs; when a countdown hits zero, buzz and advance (once per step).
  useEffect(() => {
    if (!timer.running || phase !== 'active' || !step) return;
    const iv = setInterval(() => {
      const ts = Date.now();
      setNow(ts);
      if (countdownDone(timer, step.timer, ts) && finishedStepRef.current !== progress.stepIndex) {
        finishedStepRef.current = progress.stepIndex;
        Vibration.vibrate(step.isRest ? [0, 250, 120, 250] : 400);
        go({ type: 'complete' });
      }
    }, 250);
    return () => clearInterval(iv);
  }, [timer, phase, step, progress.stepIndex, go]);

  // Android hardware back → confirm instead of silently leaving.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (phase === 'active') {
        setLeaveOpen(true);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [phase]);

  const exit = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), []);

  if (!session || !profile) {
    return (
      <Screen title="Workout" backIcon="close">
        <EmptyState icon="alert-circle-outline" title="Workout not found" message="This session is no longer in your programme." actionLabel="Back to Today" onAction={() => router.replace('/')} />
      </Screen>
    );
  }

  const workTotal = steps.filter((s) => !s.isRest).length;
  const workDone = countWork(steps, progress.completed);
  const skippedWork = countWork(steps, progress.skipped);
  const tStart = () => {
    const ts = Date.now();
    setNow(ts);
    setTimer((t) => startTimer(t, step?.timer ?? null, ts));
  };
  const tPause = () => setTimer((t) => pauseTimer(t, step?.timer ?? null, Date.now()));

  const finishWorkout = () => {
    if (saving || rpe === null) return;
    setSaving(true);
    const minutes = Math.max(1, Math.round((Date.now() - new Date(startedAt).getTime()) / 60000));
    // Finishing is idempotent; a run that was never started records nothing.
    const runSummary = gpsMode === 'gps' && tracker.sessionId === session.id ? tracker.finish() : null;
    const ok = completeSession({
      sessionId: session.id,
      plannedSessionId: plannedId,
      completedAt: new Date().toISOString(),
      date: today,
      rpe,
      durationMin: Math.min(minutes, 240),
      stepsCompleted: workDone,
      stepsSkipped: skippedWork,
      notes: notes.trim(),
      run: runSummary && runSummary.activeSec > 0 ? runSummary : undefined,
      sets: Object.keys(sets).length ? sets : undefined,
    });
    if (!ok) setSaveError('This session was already recorded, so it wasn’t saved again.');
    setPhase('done');
  };

  const testsInSession = [...new Set(steps.filter((s) => s.testId).map((s) => s.testId!))];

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
        onBack={() => {
          setPhase('active');
          go({ type: 'back' });
        }}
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
        {gpsMode === 'gps' && tracker.sessionId === session.id && tracker.state.status !== 'idle' ? (
          <Notice tone="accent" title="Run will be saved with this session" icon="navigate">
            {`${formatKm(tracker.state.distanceM)} · average ${formatPace(averagePace(tracker.state, tracker.now))}. The run is paused while you rate it.`}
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

  // ---------- Intro ----------
  if (phase === 'intro') {
    return (
      <Screen
        title="Ready?"
        backIcon="close"
        onBack={exit}
        footer={
          <Button
            label={resumable ? `Resume at step ${progress.stepIndex + 1}` : 'Begin workout'}
            size="lg"
            icon="play"
            disabled={gpsMode === 'undecided'}
            onPress={begin}
            accessibilityHint={gpsMode === 'undecided' ? 'Choose GPS or no GPS first' : undefined}
          />
        }
      >
        <Text variant="h1">{session.title}</Text>
        <Text variant="body" tone="secondary">
          {session.purpose}
        </Text>
        <Row gap={spacing.sm}>
          <Badge label={`~${session.durationMin} min`} tone="neutral" icon="time-outline" />
          <Badge label={`${workTotal} steps`} tone="neutral" icon="list-outline" />
        </Row>
        {resumable ? <Notice tone="accent" title="Workout in progress">{`You’ve done ${workDone} of ${workTotal} steps. Pick up where you left off.`}</Notice> : null}
        <Card>
          <Text variant="label" tone="secondary">
            How it works
          </Text>
          {[
            'Rest and recovery timers start automatically and buzz when finished.',
            'Timed efforts: tap Start. Distance reps: tap Start, then Rep done.',
            'Skip anything that doesn’t feel right — safety beats completion.',
            'Your progress is saved if you leave the app.',
          ].map((t) => (
            <Text key={t} variant="small" tone="secondary">
              • {t}
            </Text>
          ))}
        </Card>
        {gpsSupported ? (
          <View style={{ gap: spacing.sm }}>
            <Text variant="label" tone="secondary">
              Pace tracking
            </Text>
            <OptionCard
              title="Track with GPS (outdoors)"
              description="Live pace in min/km, distance and splits. Location is used only while the run is active."
              icon="navigate"
              selected={gpsMode === 'gps'}
              onPress={() => setGpsMode('gps')}
            />
            <OptionCard
              title="No GPS (indoors, treadmill or manual)"
              description="Timed workout only. GPS pace isn’t reliable on a treadmill or indoors."
              icon="timer-outline"
              selected={gpsMode === 'manual'}
              onPress={() => setGpsMode('manual')}
            />
          </View>
        ) : null}
        <Notice tone="warning">Stop immediately if you feel sharp or worsening pain, dizziness or chest discomfort.</Notice>
      </Screen>
    );
  }

  // ---------- Active ----------
  if (!step) return null;
  const ms = displayMs(timer, step.timer, now);
  const nextStep = steps[progress.stepIndex + 1];
  const itemHasMore = nextStep && nextStep.itemKey === step.itemKey;
  const timerLabel = step.timer?.mode === 'stopwatch' ? 'Elapsed' : step.timer ? 'Remaining' : null;

  // Grey suggestion for this set, from the same set the last time this exercise was logged.
  const setRec = step.log ? recommendSet(step.log, step.log.setIndex, previousSets(completions, step.log.key, plannedId)?.sets ?? null, sets[step.log.key]) : null;

  /** Ticks the step; for a gym set, logs kg × reps (blank boxes take the grey suggestion). */
  const completeStep = () => {
    if (step.log && setRec) {
      const { key, setIndex } = step.log;
      const row = [...(sets[key] ?? [])];
      while (row.length < setIndex) row.push({ weightKg: null, reps: null });
      row[setIndex] = entryFromInputs(weightText, repsText, setRec);
      const nextSets = { ...sets, [key]: row };
      setSets(nextSets);
      go({ type: 'complete' }, nextSets);
    } else go({ type: 'complete' });
  };

  return (
    <Screen
      title={step.blockTitle}
      backIcon="close"
      onBack={() => setLeaveOpen(true)}
      headerRight={
        <Text variant="small" tone="muted">
          {progress.stepIndex + 1}/{steps.length}
        </Text>
      }
      footer={
        <>
          <PrimaryControls step={step} timer={timer} onStart={tStart} onPause={tPause} onComplete={completeStep} onAdd={() => setTimer((t) => addTime(t, 15000))} />
          <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
            <Button label="Back" variant="ghost" icon="play-back" fullWidth={false} disabled={progress.stepIndex === 0} onPress={() => go({ type: 'back' })} />
            {itemHasMore && !step.isRest ? (
              <Button label="End exercise" variant="ghost" fullWidth={false} onPress={() => go({ type: 'skipRemainingOfItem', steps })} accessibilityHint="Skips the remaining sets of this exercise" />
            ) : null}
            <Button label={step.isRest ? 'Skip rest' : 'Skip'} variant="ghost" icon="play-forward" fullWidth={false} onPress={() => go({ type: 'skip' })} />
          </Row>
        </>
      }
    >
      <ProgressBar value={workDone / Math.max(1, workTotal)} accessibilityLabel={`${workDone} of ${workTotal} steps complete`} />

      {gpsMode === 'gps' ? (
        <RunPanel
          step={step}
          repStartDistanceM={repStartDistance}
          repElapsedSec={step.timer ? (step.timer.mode === 'countdown' ? (step.timer.seconds * 1000 - ms) / 1000 : ms / 1000) : 0}
          onContinueWithoutGps={() => {
            tracker.discard();
            setGpsMode('manual');
          }}
        />
      ) : null}

      <View style={[styles.stage, step.isRest && styles.stageRest]}>
        <Text variant="label" tone={step.isRest ? 'info' : 'accent'}>
          {step.kind === 'warmup' ? 'Warm-up' : step.kind === 'cooldown' ? 'Cool-down' : step.isRest ? 'Recover' : step.kind === 'test' ? 'Test' : 'Work'}
        </Text>
        <Text variant="h1" center>
          {step.title}
        </Text>
        <Text variant="h3" tone="secondary" center>
          {step.subtitle}
        </Text>
        {step.timer ? (
          <View style={{ alignItems: 'center' }} accessible accessibilityLabel={`${timerLabel} ${formatDuration(ms / 1000)}`} accessibilityLiveRegion="polite">
            <Text style={[typeScale.timer, { color: step.isRest ? colors.info : colors.text }]}>{formatDuration(step.timer.mode === 'countdown' ? Math.ceil(ms / 1000) : Math.floor(ms / 1000))}</Text>
            <Text variant="caption" tone="muted">
              {timerLabel}
              {!timer.running && ms > 0 ? ' · paused' : ''}
            </Text>
          </View>
        ) : null}
        {step.detail ? (
          <Text variant="small" tone="secondary" center>
            {step.detail}
          </Text>
        ) : null}
        {step.kind === 'set' || step.kind === 'warmup' ? (
          <View style={{ alignSelf: 'center' }}>
            <VideoLink name={step.title} />
          </View>
        ) : null}
      </View>

      {step.log && setRec ? (
        <SetLogger
          rec={setRec}
          bodyweight={step.log.bodyweight}
          weightText={weightText}
          repsText={repsText}
          onWeight={setWeightText}
          onReps={setRepsText}
          setLabel={step.subtitle}
        />
      ) : null}

      {step.cues.length > 0 && step.kind !== 'test' && !showCues ? (
        <Pressable onPress={() => setShowCues(true)} accessibilityRole="button" style={{ alignSelf: 'center', padding: spacing.sm }}>
          <Text variant="small" tone="muted">
            Show coaching cues
          </Text>
        </Pressable>
      ) : null}
      {step.cues.length > 0 && (step.kind === 'test' || showCues) ? (
        <Card>
          <Text variant="label" tone="secondary">
            {step.kind === 'test' ? 'Protocol' : 'Coaching cues'}
          </Text>
          {step.cues.map((c) => (
            <Row key={c} gap={spacing.sm} style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
              <Text variant="small" tone="accent">
                •
              </Text>
              <Text variant="small" tone="secondary" style={{ flex: 1 }}>
                {c}
              </Text>
            </Row>
          ))}
        </Card>
      ) : null}

      {nextStep ? (
        <Text variant="small" tone="muted">
          Up next: {nextStep.title} · {nextStep.subtitle}
        </Text>
      ) : (
        <Text variant="small" tone="muted">
          Last step
        </Text>
      )}

      <ConfirmModal
        visible={leaveOpen}
        title="Leave workout?"
        message="Your progress is saved — you can resume from the Today screen."
        onDismiss={() => setLeaveOpen(false)}
        actions={[
          { label: 'Keep going', variant: 'primary', onPress: () => setLeaveOpen(false) },
          { label: 'Save & leave', variant: 'secondary', onPress: () => { setLeaveOpen(false); tPause(); exit(); } },
          {
            label: 'Discard workout',
            variant: 'danger',
            onPress: () => {
              setLeaveOpen(false);
              setActiveWorkout(null);
              if (tracker.sessionId === session.id) tracker.discard();
              exit();
            },
          },
        ]}
      />
    </Screen>
  );
}

function PrimaryControls({
  step,
  timer,
  onStart,
  onPause,
  onComplete,
  onAdd,
}: {
  step: WorkoutStep;
  timer: TimerState;
  onStart: () => void;
  onPause: () => void;
  onComplete: () => void;
  onAdd: () => void;
}) {
  if (step.isRest) {
    return (
      <Row gap={spacing.sm} style={{ flexWrap: 'nowrap' }}>
        <Button label={timer.running ? 'Pause' : 'Resume'} variant="secondary" icon={timer.running ? 'pause' : 'play'} onPress={timer.running ? onPause : onStart} style={{ flex: 1 }} />
        <Button label="+15 s" variant="secondary" onPress={onAdd} style={{ flex: 1 }} />
      </Row>
    );
  }
  if (!step.timer) {
    return <Button label={step.kind === 'set' ? 'Set done' : 'Done'} size="lg" icon="checkmark" onPress={onComplete} />;
  }
  if (step.timer.mode === 'stopwatch') {
    return timer.running || timer.bankedMs > 0 ? (
      <Row gap={spacing.sm} style={{ flexWrap: 'nowrap' }}>
        <IconButton icon={timer.running ? 'pause' : 'play'} label={timer.running ? 'Pause' : 'Resume'} onPress={timer.running ? onPause : onStart} style={styles.round} />
        <Button label="Rep done" size="lg" icon="checkmark" onPress={onComplete} style={{ flex: 1 }} />
      </Row>
    ) : (
      <Row gap={spacing.sm} style={{ flexWrap: 'nowrap' }}>
        <Button label="Start" size="lg" icon="play" onPress={onStart} style={{ flex: 1 }} />
        <Button label="Rep done" size="lg" variant="secondary" onPress={onComplete} style={{ flex: 1 }} />
      </Row>
    );
  }
  // countdown work
  return timer.running ? (
    <Row gap={spacing.sm} style={{ flexWrap: 'nowrap' }}>
      <Button label="Pause" size="lg" variant="secondary" icon="pause" onPress={onPause} style={{ flex: 1 }} />
      <Button label="Done" size="lg" icon="checkmark" onPress={onComplete} style={{ flex: 1 }} />
    </Row>
  ) : (
    <Row gap={spacing.sm} style={{ flexWrap: 'nowrap' }}>
      <Button label={timer.bankedMs < (step.timer.seconds * 1000) ? 'Resume' : 'Start'} size="lg" icon="play" onPress={onStart} style={{ flex: 1 }} />
      <Button label="Done" size="lg" variant="secondary" onPress={onComplete} style={{ flex: 1 }} />
    </Row>
  );
}

/** Summary of the kg × reps logged in this session, grouped by exercise. */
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
  stage: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  stageRest: { borderColor: 'rgba(141,184,232,0.35)', backgroundColor: 'rgba(141,184,232,0.06)' },
  round: { width: 60, height: 60, borderRadius: radius.lg, backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.border },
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
