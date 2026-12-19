/**
 * Live GPS running panel shown during outdoor running workouts.
 * Pace is always shown as min/km; nothing is shown that GPS did not measure.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Notice, Row } from '@/components/ui/primitives';
import { Text } from '@/components/ui/Text';
import {
  averagePace,
  comparePace,
  currentPace,
  formatElapsed,
  formatKm,
  formatPace,
  formatPaceRange,
  paceSecPerKm,
  signalState,
  trackedMs,
  activeMs,
  type PaceComparison,
} from '@/engine/gps';
import type { WorkoutStep } from '@/engine/workout';
import { useRunTracker } from '@/state/RunTracker';
import { colors, radius, spacing, type as typeScale } from '@/theme/tokens';

interface Props {
  step: WorkoutStep | undefined;
  /** Distance (m) when the current rep started, for per-rep distance/pace. */
  repStartDistanceM: number | null;
  repElapsedSec: number;
  onContinueWithoutGps: () => void;
}

const COMPARE: Record<PaceComparison, { label: string; color: string; icon: React.ComponentProps<typeof Ionicons>['name'] }> = {
  faster: { label: 'Faster than target', color: colors.warning, icon: 'arrow-up-circle' },
  within: { label: 'On target', color: colors.accent, icon: 'checkmark-circle' },
  slower: { label: 'Slower than target', color: colors.info, icon: 'arrow-down-circle' },
};

export function RunPanel({ step, repStartDistanceM, repElapsedSec, onContinueWithoutGps }: Props) {
  const run = useRunTracker();
  const { state, availability, now } = run;

  if (availability === 'requesting') {
    return (
      <View style={styles.panel}>
        <Text variant="small" tone="secondary">
          Requesting location permission…
        </Text>
      </View>
    );
  }
  if (availability === 'denied' || availability === 'services-off' || availability === 'error') {
    const title = availability === 'denied' ? 'Location permission is off' : availability === 'services-off' ? 'Location services are turned off' : 'GPS is unavailable';
    const body =
      availability === 'denied'
        ? 'FORGE can’t measure pace or distance without location access. You can allow it in Settings, or carry on with the timed workout.'
        : availability === 'services-off'
          ? 'Turn on Location in your phone’s settings to track this run, or carry on with the timed workout.'
          : `${run.errorMessage ?? 'Location could not be started.'} You can carry on with the timed workout.`;
    return (
      <View style={styles.panel}>
        <Notice tone="warning" title={title}>
          {body}
        </Notice>
        <Row gap={spacing.sm} style={{ flexWrap: 'nowrap' }}>
          {availability !== 'error' ? <Button label="Open Settings" variant="secondary" onPress={run.openSettings} style={{ flex: 1 }} /> : null}
          <Button label="Continue without GPS" variant="secondary" onPress={onContinueWithoutGps} style={{ flex: 1 }} />
        </Row>
      </View>
    );
  }
  if (availability === 'off') return null;

  const signal = signalState(state, now);
  const signalText = { searching: 'Searching for GPS…', good: 'GPS good', weak: 'GPS weak', lost: 'GPS signal lost' }[signal];
  const signalColor = signal === 'good' ? colors.accent : signal === 'weak' ? colors.warning : signal === 'lost' ? colors.danger : colors.textMuted;

  if (state.status === 'idle') {
    return (
      <View style={styles.panel}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text variant="label" tone="secondary">
            Live GPS
          </Text>
          <Row gap={6}>
            <View style={[styles.dot, { backgroundColor: signalColor }]} />
            <Text variant="caption" tone="secondary">
              {signalText}
            </Text>
          </Row>
        </Row>
        <Button label="Start run" size="lg" icon="navigate" onPress={run.start} accessibilityHint="Starts live GPS pace and distance tracking" />
        <Text variant="caption" tone="muted">
          Location is used only while this run is active. Keep FORGE open with the screen on — if the phone locks, tracking pauses and that time isn’t counted in your pace.
        </Text>
      </View>
    );
  }

  const live = currentPace(state, now);
  const avg = averagePace(state, now);
  const running = state.status === 'running';
  const liveLabel = !running
    ? 'Run paused'
    : signal === 'searching'
      ? 'Searching for GPS…'
      : signal === 'lost'
        ? 'GPS signal lost — distance paused'
        : live === null
          ? state.lastMoveAt === null || now - state.lastMoveAt > 10_000
            ? 'Not moving'
            : 'Measuring…'
          : 'Current pace · last 30 s';

  // Per-rep feedback for interval work steps.
  const isRunWork = step?.kind === 'run' && step.run && repStartDistanceM !== null;
  const repDistance = isRunWork ? Math.max(0, state.distanceM - (repStartDistanceM ?? 0)) : 0;
  const shortTimedRep = isRunWork && (step!.run!.workSec ?? 0) > 0 && (step!.run!.workSec ?? 0) < 60;
  const longTimedRep = isRunWork && (step!.run!.workSec ?? 0) >= 60;
  const distanceRep = isRunWork && !!step!.run!.distanceM && !step!.run!.workSec;
  const repPace = longTimedRep && repElapsedSec >= 20 && repDistance >= 50 ? paceSecPerKm(repDistance, repElapsedSec) : null;
  const cmp = comparePace(repPace, step?.run?.targetPace);

  const untrackedSec = Math.round(state.untrackedMs / 1000);

  return (
    <View style={styles.panel} accessibilityLiveRegion="polite">
      <Row style={{ justifyContent: 'space-between' }}>
        <Text variant="label" tone={running ? 'accent' : 'secondary'}>
          {running ? 'Run active · location on' : 'Run paused'}
        </Text>
        <Row gap={6}>
          <View style={[styles.dot, { backgroundColor: signalColor }]} />
          <Text variant="caption" tone="secondary">
            {signalText}
          </Text>
        </Row>
      </Row>

      <View style={{ alignItems: 'center' }} accessible accessibilityLabel={`Current pace ${live === null ? 'not available' : formatPace(live).replace('/km', 'per kilometre')}`}>
        <Text style={[typeScale.timer, { fontSize: 64, lineHeight: 72, color: live === null ? colors.textMuted : colors.text }]}>{formatPace(live, false)}</Text>
        <Text variant="caption" tone="muted">
          {live === null ? liveLabel : `/km · ${liveLabel}`}
        </Text>
      </View>

      <View style={styles.grid}>
        <Metric label="Avg pace" value={formatPace(avg, false)} unit="/km" />
        <Metric label="Distance" value={formatKm(state.distanceM).replace(' km', '')} unit="km" />
        <Metric label="Run time" value={formatElapsed(activeMs(state, now))} />
      </View>

      {longTimedRep && step?.run?.targetPace ? (
        <View style={styles.target}>
          <Text variant="caption" tone="muted">
            {`TARGET ${formatPaceRange(step.run.targetPace)} · THIS REP ${repPace ? formatPace(repPace) : 'measuring…'}`}
          </Text>
          {cmp ? (
            <Row gap={6}>
              <Ionicons name={COMPARE[cmp].icon} size={18} color={COMPARE[cmp].color} />
              <Text variant="bodyStrong" style={{ color: COMPARE[cmp].color }}>
                {COMPARE[cmp].label}
              </Text>
            </Row>
          ) : null}
        </View>
      ) : null}
      {shortTimedRep ? (
        <View style={styles.target}>
          <Text variant="caption" tone="muted">
            {`THIS REP ${Math.round(repDistance)} m${step?.run?.targetText ? ` · ${step.run.targetText}` : ''}`}
          </Text>
          <Text variant="caption" tone="muted">
            Short reps: GPS distance is approximate — use your marked line as the real target.
          </Text>
        </View>
      ) : null}
      {distanceRep ? (
        <Text variant="caption" tone="muted">
          GPS can’t measure short sprints accurately. Run this rep on feel and use the stopwatch.
        </Text>
      ) : null}
      {untrackedSec > 0 ? (
        <Text variant="caption" tone="warning">
          {`${formatElapsed(untrackedSec * 1000)} without usable GPS (phone locked, app in background or no signal). That time isn’t counted in your average pace. Tracked time ${formatElapsed(trackedMs(state, now))}.`}
        </Text>
      ) : null}

      <Button label={running ? 'Pause run' : 'Resume run'} variant="secondary" icon={running ? 'pause' : 'play'} onPress={running ? run.pause : run.resume} />
    </View>
  );
}

function Metric({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <View style={styles.metric} accessible accessibilityLabel={`${label} ${value} ${unit === '/km' ? 'per kilometre' : unit ?? ''}`}>
      <Text variant="caption" tone="muted">
        {label.toUpperCase()}
      </Text>
      <Text variant="h2" style={{ fontVariant: ['tabular-nums'] }}>
        {value}
        {unit ? (
          <Text variant="small" tone="secondary">
            {` ${unit}`}
          </Text>
        ) : null}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  grid: { flexDirection: 'row', gap: spacing.sm },
  metric: { flex: 1, backgroundColor: colors.surfaceRaised, borderRadius: radius.md, padding: spacing.sm, gap: 2 },
  target: { gap: 4, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border },
});
