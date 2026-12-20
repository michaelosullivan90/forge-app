/**
 * Run tracker: live distance, time, pace and speed that follow the session.
 *
 * It reads the session's running (see engine/runPlan.ts) and drives it rep by
 * rep: timed reps end on the clock and are checked against their distance,
 * distance reps end when GPS passes the distance, recoveries count down, and
 * the 1200 m time trial stops itself at exactly 1200 m with the time, 200 m
 * splits and MAS. At the end you get the full run: route, distance, time,
 * average and max speed, pace and every rep.
 *
 * Running-only sessions are completed here. On a shared day (e.g. Intervals +
 * Upper Body) only the running is tracked; it is kept and saved with the
 * session when the rest of the day is done.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, Vibration, View } from 'react-native';

import { RunRecordCard } from '@/components/run/RunRecordCard';
import { Button } from '@/components/ui/Button';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { Card, EmptyState, Notice, OptionCard, ProgressBar, Row } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { activeMs, averagePace, currentPace, currentSpeedMps, formatElapsed, formatKm, formatKmh, formatPace, signalState, type RunSummary } from '@/engine/gps';
import { getSessionById } from '@/engine/programme';
import { beginSegments, buildRunPlan, isRunOnlySession, lap, segDistanceM, segElapsedMs, tick, TIME_TRIAL_ID, TIME_TRIAL_M } from '@/engine/runPlan';
import { masFrom1200 } from '@/engine/running';
import { formatMas } from '@/engine/targets';
import { useStore } from '@/state/AppStore';
import { useRunTracker } from '@/state/RunTracker';
import { colors, radius, spacing, type as typeScale } from '@/theme/tokens';
import type { RunRecord } from '@/types';

type Phase = 'setup' | 'warmup' | 'active' | 'summary' | 'saved';

const RPE_LABELS: Record<number, string> = {
  1: 'Very easy', 2: 'Easy', 3: 'Moderate', 4: 'Somewhat hard', 5: 'Hard',
  6: 'Hard+', 7: 'Very hard', 8: 'Very hard+', 9: 'Near maximal', 10: 'Maximal',
};

const clockText = (ms: number) => formatElapsed(Math.max(0, ms));
const countdownText = (ms: number) => formatElapsed(Math.ceil(Math.max(0, ms) / 1000) * 1000);

export default function RunScreen() {
  useKeepAwake();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile, programme, completions, completeSession, addTestResult, setPendingRun, pendingRuns, today } = useStore();
  const tracker = useRunTracker();
  const session = profile && programme && id ? getSessionById(programme, profile, id) : null;
  const plan = useMemo(() => (session ? buildRunPlan(session) : null), [session]);
  const plannedId = session?.variantOf ?? session?.id ?? '';
  const runOnly = session ? isRunOnlySession(session) : false;
  const inProgress = tracker.sessionId === id && (tracker.state.status === 'running' || tracker.state.status === 'paused');

  const [phase, setPhase] = useState<Phase>(inProgress ? 'active' : 'setup');
  const [useGps, setUseGps] = useState(true);
  const [ticked, setTicked] = useState<number[]>([]);
  const [now, setNow] = useState(0);
  const [record, setRecord] = useState<RunRecord | null>(null);
  const [saveTest, setSaveTest] = useState(true);
  const [rpe, setRpe] = useState<number | null>(null);
  const [notes, setNotes] = useState('');
  const [finishOpen, setFinishOpen] = useState(false);
  const [lastRep, setLastRep] = useState<string | null>(null);

  const gps = tracker.gps;
  const clock = Math.max(now, tracker.now);

  /** Ends the run and builds the record (route, speeds, reps, time trial). */
  const finishRun = () => {
    const { progress } = tracker.snapshot();
    const summary: RunSummary | null = tracker.finish();
    const base: RunSummary = summary ?? { source: 'gps', distanceM: 0, activeSec: 0, trackedSec: 0, untrackedSec: 0, avgPaceSecPerKm: null, splits: [], acceptedPoints: 0, rejectedPoints: 0 };
    setRecord({
      ...base,
      reps: progress.reps.map(({ index: _i, ...r }) => r),
      timeTrial: progress.timeTrial ?? undefined,
    });
    setSaveTest(Boolean(progress.timeTrial && progress.timeTrial.reliable));
    setPhase('summary');
  };

  // Follow the session: check the clock and GPS four times a second.
  useEffect(() => {
    if (phase !== 'active' || !plan) return;
    const iv = setInterval(() => {
      const t = Date.now();
      setNow(t);
      const snap = tracker.snapshot();
      const r = tick(plan, snap.progress, snap.state, t, tracker.gps);
      if (r.progress !== snap.progress) tracker.setProgress(r.progress);
      if (!r.event) return;
      const done = r.progress.reps[r.progress.reps.length - 1];
      if (done && r.progress.reps.length !== snap.progress.reps.length) {
        setLastRep(`${done.distanceM !== null ? `${done.distanceM} m` : ''}${done.targetM ? ` of ${done.targetM} m` : ''}${done.hit === true ? ' ✓' : done.hit === false ? ' — short' : ''}`.trim() || null);
      }
      if (r.event === 'time-trial-finished') {
        Vibration.vibrate([0, 500, 150, 500]);
        finishRun();
      } else if (r.event === 'all-done') {
        Vibration.vibrate([0, 400, 120, 400]);
        finishRun();
      } else {
        const nextSeg = plan.segments[r.progress.segIndex];
        Vibration.vibrate(nextSeg?.kind === 'work' ? [0, 250, 100, 250, 100, 250] : 400);
      }
    }, 250);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, plan, tracker.gps]);

  if (!session || !profile || !plan) {
    return (
      <Screen title="Run" backIcon="close">
        <EmptyState icon="alert-circle-outline" title="Session not found" message="This session is no longer in your programme." actionLabel="Back to Today" onAction={() => router.replace('/')} />
      </Screen>
    );
  }

  const exit = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const done = completions[plannedId];
  const work = plan.segments.filter((s) => s.kind === 'work');
  const ttOnly = plan.hasTimeTrial && work.length === 1;

  // ---------- Setup ----------
  if (phase === 'setup') {
    const begin = async () => {
      if (useGps) {
        const ok = await tracker.enable(session.id);
        if (!ok) return; // the notice below explains why
      } else if (!tracker.startClockOnly(session.id)) return;
      setPhase(plan.warmUp.length ? 'warmup' : 'active');
      if (!plan.warmUp.length) startRun();
    };
    const blocked = tracker.availability === 'denied' || tracker.availability === 'services-off' || tracker.availability === 'error';
    return (
      <Screen title="Run tracker" backIcon="close" onBack={exit} footer={<Button label="Continue" size="lg" icon="arrow-forward" onPress={begin} loading={tracker.availability === 'requesting'} />}>
        <Text variant="h1">{session.title}</Text>
        {done ? <Notice tone="info">This session is already recorded. You can still track a run, but it won’t be saved again.</Notice> : null}
        <Card>
          <Text variant="label" tone="secondary">
            What the tracker follows
          </Text>
          {ttOnly ? (
            <Text variant="small" tone="secondary">
              Your 1200 m time trial. Tap Start on the line: distance, speed and time run live, and the clock stops itself at 1200 m with your time, 200 m splits and MAS.
            </Text>
          ) : (
            <Text variant="small" tone="secondary">
              {`${work.length} rep${work.length === 1 ? '' : 's'} from your session. Each rep shows live distance against its target, recoveries count down and the next rep starts with a buzz. ${plan.hasTimeTrial ? 'The 1200 m stops itself at 1200 m.' : ''}`}
            </Text>
          )}
          {!runOnly ? (
            <Text variant="caption" tone="muted">
              Only the running part of today is tracked here. It’s saved with the session when you finish the rest.
            </Text>
          ) : null}
        </Card>
        <OptionCard title="Track with GPS (outdoors)" description="Live distance, pace (min/km), speed (km/h), route and splits." icon="navigate" selected={useGps} onPress={() => setUseGps(true)} />
        <OptionCard title="No GPS (treadmill or indoors)" description="Clock and reps only. Tap Lap at the end of distance reps." icon="timer-outline" selected={!useGps} onPress={() => setUseGps(false)} />
        {blocked ? (
          <Notice tone="warning" title={tracker.availability === 'denied' ? 'Location permission is off' : tracker.availability === 'services-off' ? 'Location services are off' : 'GPS is unavailable'}>
            {tracker.availability === 'error' ? `${tracker.errorMessage ?? 'Location could not be started.'} Choose No GPS to carry on.` : 'Allow location for FORGE in Settings, or choose No GPS to carry on with the clock.'}
          </Notice>
        ) : null}
        {blocked && tracker.availability !== 'error' ? <Button label="Open Settings" variant="secondary" onPress={tracker.openSettings} /> : null}
        <Text variant="caption" tone="muted">
          Location is only used while this run is active. Keep FORGE open with the screen on — if the phone locks, the phone stops sending locations and that time isn’t counted in your pace.
        </Text>
      </Screen>
    );
  }

  function startRun() {
    tracker.start();
    const { state } = tracker.snapshot();
    const t = Date.now();
    tracker.setProgress(beginSegments(plan!, state, t));
    setNow(t);
    setLastRep(null);
  }

  // ---------- Warm-up ----------
  if (phase === 'warmup') {
    const signal = signalState(tracker.state, clock || tracker.now);
    return (
      <Screen
        title="Warm-up"
        backIcon="close"
        onBack={exit}
        footer={
          <Button
            label={ttOnly ? 'Start the 1200 m' : 'Start run'}
            size="lg"
            icon="play"
            onPress={() => {
              startRun();
              setPhase('active');
            }}
            accessibilityHint={ttOnly ? 'The clock starts now and stops at 1200 metres' : 'Starts the first rep'}
          />
        }
      >
        <Text variant="h2">{session.title}</Text>
        {gps ? <SignalLine signal={signal} /> : null}
        <Text variant="small" tone="secondary">
          Tick them off as you go. GPS finds its signal while you warm up.
        </Text>
        {plan.warmUp.map((w, i) => {
          const on = ticked.includes(i);
          return (
            <Pressable
              key={`${w.name}-${i}`}
              onPress={() => setTicked(on ? ticked.filter((x) => x !== i) : [...ticked, i])}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              style={[styles.check, on && { borderColor: colors.accentBorder }]}
            >
              <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={on ? colors.accent : colors.textMuted} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong" style={on ? { color: colors.textMuted } : undefined}>
                  {w.name}
                </Text>
                {w.detail ? (
                  <Text variant="caption" tone="muted">
                    {w.detail}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          );
        })}
        {ttOnly ? <Notice tone="accent">Stand on your start line. The clock starts when you tap Start and stops itself at 1200 m.</Notice> : null}
      </Screen>
    );
  }

  // ---------- Summary ----------
  if (phase === 'summary' || phase === 'saved') {
    const tt = record?.timeTrial;
    const ttMas = tt && tt.distanceM >= TIME_TRIAL_M ? masFrom1200(tt.sec) : null;
    const save = () => {
      if (!record) return;
      const finalRecord: RunRecord = tt && saveTest && ttMas ? { ...record, timeTrial: { ...tt, savedAsTest: true } } : record;
      if (tt && saveTest && ttMas) {
        const stamp = new Date().toISOString();
        addTestResult({ id: `${TIME_TRIAL_ID}-${stamp}`, testId: TIME_TRIAL_ID, date: today, value: Math.round(tt.sec * 10) / 10, notes: gps ? 'Timed by GPS in the run tracker' : 'Timed in the run tracker', createdAt: stamp });
      }
      if (!done) {
        if (runOnly) {
          completeSession({
            sessionId: session.id,
            plannedSessionId: plannedId,
            completedAt: new Date().toISOString(),
            date: today,
            rpe: rpe ?? 5,
            durationMin: Math.max(1, Math.round(record.activeSec / 60) + 10),
            stepsCompleted: (record.reps?.length ?? 0) + (tt ? 1 : 0),
            stepsSkipped: 0,
            notes: notes.trim(),
            run: finalRecord,
          });
        } else setPendingRun(plannedId, finalRecord);
      }
      if (runOnly || done) setPhase('saved');
      else exit();
    };
    if (phase === 'saved') {
      return (
        <Screen title="Run saved" backIcon="close" onBack={() => router.replace('/')} footer={<Button label="Back to Today" size="lg" onPress={() => router.replace('/')} />}>
          <View style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg }}>
            <View style={styles.doneBadge}>
              <Ionicons name="checkmark" size={40} color={colors.onAccent} />
            </View>
            <Text variant="h2" center>
              {session.title}
            </Text>
            {tt && saveTest && ttMas ? (
              <Text variant="small" tone="accent" center>
                {`1200 m result saved — your running targets now use MAS ${formatMas(ttMas)}.`}
              </Text>
            ) : null}
          </View>
          {record ? <RunRecordCard run={record} /> : null}
        </Screen>
      );
    }
    return (
      <Screen
        title="Your run"
        backIcon="close"
        onBack={save}
        footer={<Button label={runOnly ? 'Save run' : 'Save and back to the session'} size="lg" icon="checkmark" disabled={runOnly && !done && rpe === null} onPress={save} />}
      >
        {record ? <RunRecordCard run={record} /> : null}
        {tt && ttMas ? (
          <OptionCard
            title={`Save ${formatElapsed(Math.floor(tt.sec) * 1000)} as my 1200 m result`}
            description={`Sets your MAS to ${formatMas(ttMas)}, which updates every interval and aerobic distance in your plan.`}
            icon="stopwatch-outline"
            selected={saveTest}
            onPress={() => setSaveTest(!saveTest)}
          />
        ) : null}
        {tt && !ttMas ? <Notice tone="warning">This time isn’t a usable 1200 m result, so it won’t change your targets. Record it from the test screen if you timed it yourself.</Notice> : null}
        {runOnly && !done ? (
          <>
            <Text variant="label" tone="secondary">
              How hard was it? (1–10)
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
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Notes (optional)"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              multiline
              maxLength={300}
              accessibilityLabel="Run notes"
            />
          </>
        ) : null}
      </Screen>
    );
  }

  // ---------- Active ----------
  const { state, progress } = tracker;
  const seg = plan.segments[progress.segIndex];
  const running = state.status === 'running';
  const segMs = segElapsedMs(progress, state, clock);
  const segM = segDistanceM(progress, state);
  const signal = signalState(state, clock);
  const pace = currentPace(state, clock);
  const speed = currentSpeedMps(state, clock);
  const workNo = seg ? plan.segments.slice(0, seg.index + 1).filter((s) => s.kind === 'work').length : work.length;
  const recover = seg?.kind === 'recover';
  const accent = recover ? colors.info : colors.accent;

  let hero: React.ReactNode;
  if (!seg) {
    hero = (
      <>
        <Text style={[typeScale.timer, styles.heroNum]}>{clockText(activeMs(state, clock))}</Text>
        <Text variant="small" tone="secondary" center>
          All reps done — keep going or tap Finish.
        </Text>
      </>
    );
  } else if (seg.timeTrial) {
    const left = Math.max(0, TIME_TRIAL_M - segM);
    hero = (
      <>
        <Text style={[typeScale.timer, styles.heroNum]}>{clockText(segMs)}</Text>
        {gps ? (
          <>
            <ProgressBar value={segM / TIME_TRIAL_M} height={10} accessibilityLabel={`${Math.round(segM)} of 1200 metres`} />
            <Row style={{ justifyContent: 'space-between' }}>
              <Text variant="h3">{`${Math.round(segM)} m`}</Text>
              <Text variant="h3" tone="secondary">{`${Math.round(left)} m to go`}</Text>
            </Row>
          </>
        ) : (
          <Text variant="small" tone="secondary" center>
            Tap “Finish line” the moment you cross 1200 m.
          </Text>
        )}
      </>
    );
  } else if (seg.endBy === 'time' && seg.durationSec) {
    const remaining = seg.durationSec * 1000 - segMs;
    const target = seg.targetM;
    hero = (
      <>
        <Text style={[typeScale.timer, styles.heroNum, { color: recover ? colors.info : colors.text }]}>{countdownText(remaining)}</Text>
        {!recover && gps ? (
          <>
            {target ? <ProgressBar value={segM / target} height={10} color={segM >= target * 0.97 ? colors.accent : colors.warning} accessibilityLabel={`${Math.round(segM)} of ${target} metres`} /> : null}
            <Row style={{ justifyContent: 'space-between' }}>
              <Text variant="h3">{`${Math.round(segM)} m`}</Text>
              {target ? <Text variant="h3" tone={segM >= target * 0.97 ? 'accent' : 'secondary'}>{segM >= target * 0.97 ? 'Target hit' : `target ${target} m`}</Text> : null}
            </Row>
          </>
        ) : null}
        {recover && seg.next ? (
          <Text variant="small" tone="secondary" center>
            {`Next: ${seg.next}`}
          </Text>
        ) : null}
      </>
    );
  } else {
    // Distance rep (ends at the distance with GPS) or a lap rep.
    hero = (
      <>
        <Text style={[typeScale.timer, styles.heroNum]}>{clockText(segMs)}</Text>
        {gps && seg.goalM ? (
          <>
            <ProgressBar value={segM / seg.goalM} height={10} accessibilityLabel={`${Math.round(segM)} of ${seg.goalM} metres`} />
            <Row style={{ justifyContent: 'space-between' }}>
              <Text variant="h3">{`${Math.round(segM)} m`}</Text>
              <Text variant="h3" tone="secondary">{seg.targetSec ? `beat ${formatElapsed(Math.round(seg.targetSec) * 1000)}` : `${Math.round(seg.goalM - segM)} m to go`}</Text>
            </Row>
          </>
        ) : (
          <Text variant="small" tone="secondary" center>
            Tap Lap at the end of the rep.
          </Text>
        )}
      </>
    );
  }

  const lapLabel = !seg ? null : seg.timeTrial ? (gps ? 'End early' : 'Finish line') : recover ? 'Skip rest' : seg.endBy === 'time' ? 'End rep' : 'Lap';
  const doLap = () => {
    const snap = tracker.snapshot();
    const t = Date.now();
    const next = lap(plan, snap.progress, snap.state, t, tracker.gps);
    tracker.setProgress(next);
    setNow(t);
    if (seg?.timeTrial) finishRun();
    else if (next.segIndex >= plan.segments.length) finishRun();
  };

  return (
    <Screen
      title={seg ? (seg.timeTrial ? '1200 m Time Trial' : recover ? 'Recover' : `Rep ${workNo} of ${work.length}`) : 'Run'}
      backIcon="close"
      onBack={() => setFinishOpen(true)}
      headerRight={gps ? <SignalDot signal={signal} /> : undefined}
      footer={
        <>
          <Row gap={spacing.sm} style={{ flexWrap: 'nowrap' }}>
            <Button label={running ? 'Pause' : 'Resume'} size="lg" variant={running ? 'secondary' : 'primary'} icon={running ? 'pause' : 'play'} onPress={running ? tracker.pause : tracker.resume} style={{ flex: 1 }} />
            {lapLabel ? <Button label={lapLabel} size="lg" variant="secondary" icon="flag-outline" onPress={doLap} style={{ flex: 1 }} /> : null}
          </Row>
          <Button label="Finish run" variant="ghost" icon="stop-circle-outline" onPress={() => setFinishOpen(true)} />
        </>
      }
    >
      <View style={[styles.stage, { borderColor: accent }]}>
        <Text variant="label" style={{ color: accent }}>
          {!seg ? 'Free running' : seg.timeTrial ? 'Time trial' : recover ? 'Recover' : 'Work'}
          {!running ? ' · paused' : ''}
        </Text>
        {seg ? (
          <>
            <Text variant="h2" center>
              {seg.timeTrial ? '1200 m' : seg.title}
            </Text>
            <Text variant="body" tone="secondary" center>
              {seg.subtitle}
            </Text>
          </>
        ) : null}
        {hero}
        {recover && lastRep ? (
          <Text variant="smallStrong" tone="accent" center>
            {`Last rep: ${lastRep}`}
          </Text>
        ) : null}
      </View>

      <View style={styles.grid}>
        <Metric label="Time" value={clockText(activeMs(state, clock))} />
        <Metric label="Distance" value={gps ? formatKm(state.distanceM).replace(' km', '') : '—'} unit={gps ? 'km' : undefined} />
      </View>
      <View style={styles.grid}>
        <Metric label="Pace" value={gps ? formatPace(pace, false) : '—'} unit={gps ? '/km' : undefined} />
        <Metric label="Speed" value={gps ? formatKmh(speed) : '—'} unit={gps ? 'km/h' : undefined} />
      </View>
      {gps ? (
        <Text variant="caption" tone="muted" center>
          {`Avg pace ${formatPace(averagePace(state, clock))} · max speed ${formatKmh(state.maxSpeedMps)} km/h`}
        </Text>
      ) : null}
      {gps && seg && !seg.timeTrial && !recover && (seg.durationSec ?? 99) < 60 ? (
        <Text variant="caption" tone="muted" center>
          Short reps: GPS is accurate to a few metres — your marked line is the real target.
        </Text>
      ) : null}
      {state.untrackedMs > 0 ? (
        <Text variant="caption" tone="warning" center>
          {`${formatElapsed(state.untrackedMs)} without usable GPS (phone locked or no signal) — not counted in your pace.`}
        </Text>
      ) : null}
      {pendingRuns[plannedId] && !runOnly ? <Notice tone="info">A run is already saved for today’s session. Finishing this one replaces it.</Notice> : null}

      <ConfirmModal
        visible={finishOpen}
        title="Finish this run?"
        message="You’ll see your full run and can save it."
        onDismiss={() => setFinishOpen(false)}
        actions={[
          { label: 'Finish and see my run', variant: 'primary', onPress: () => { setFinishOpen(false); finishRun(); } },
          { label: 'Keep running', variant: 'secondary', onPress: () => setFinishOpen(false) },
          { label: 'Discard run', variant: 'danger', onPress: () => { setFinishOpen(false); tracker.discard(); exit(); } },
        ]}
      />
    </Screen>
  );
}

function Metric({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <View style={styles.metric} accessible accessibilityLabel={`${label} ${value} ${unit === '/km' ? 'per kilometre' : (unit ?? '')}`}>
      <Text variant="caption" tone="muted">
        {label.toUpperCase()}
      </Text>
      <Text style={[typeScale.metric, { color: colors.text, fontVariant: ['tabular-nums'] }]}>
        {value}
        {unit ? <Text variant="small" tone="secondary">{` ${unit}`}</Text> : null}
      </Text>
    </View>
  );
}

const SIGNAL = {
  searching: { text: 'Finding GPS…', color: colors.textMuted },
  good: { text: 'GPS good', color: colors.accent },
  weak: { text: 'GPS weak', color: colors.warning },
  lost: { text: 'GPS lost', color: colors.danger },
} as const;

function SignalDot({ signal }: { signal: keyof typeof SIGNAL }) {
  return (
    <Row gap={6}>
      <View style={[styles.dot, { backgroundColor: SIGNAL[signal].color }]} />
      <Text variant="caption" tone="secondary">
        {SIGNAL[signal].text}
      </Text>
    </Row>
  );
}

function SignalLine({ signal }: { signal: keyof typeof SIGNAL }) {
  return (
    <View style={styles.signalLine}>
      <SignalDot signal={signal} />
      {signal !== 'good' ? (
        <Text variant="caption" tone="muted">
          {signal === 'weak'
            ? 'Low accuracy. Go outdoors with a clear view of the sky. On iPhone, check Precise Location is on: Settings → Privacy & Security → Location Services → Safari Websites.'
            : 'Best outdoors with a clear view of the sky — the first fix can take up to a minute.'}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { gap: spacing.sm, padding: spacing.lg, borderRadius: radius.xl, backgroundColor: colors.surface, borderWidth: 1, alignItems: 'stretch' },
  heroNum: { textAlign: 'center', color: colors.text },
  grid: { flexDirection: 'row', gap: spacing.sm },
  metric: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, gap: 2, borderWidth: 1, borderColor: colors.border },
  dot: { width: 8, height: 8, borderRadius: 4 },
  signalLine: { gap: 2 },
  check: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  doneBadge: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  rpeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  rpeCell: { width: '18%', aspectRatio: 1, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  rpeSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  input: { minHeight: 80, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, color: colors.text, padding: spacing.md, textAlignVertical: 'top' },
});
