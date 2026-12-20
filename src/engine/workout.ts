/**
 * Guided-workout engine.
 *
 * A session is flattened into an ordered list of steps (warm-up items, sets,
 * running reps, rests and recoveries). The workout screen walks through the
 * steps; the progression rules and timer maths live here as pure functions so
 * they can be tested without a phone.
 */
import type { RunPrescription, Session } from '@/types';
import { RUN_INTENSITY_LABEL } from '@/data/conditioning';
import { shortSuggestion } from './overload';

export type StepKind = 'warmup' | 'set' | 'run' | 'rest' | 'test' | 'cooldown';

export type StepTimer = { mode: 'countdown'; seconds: number } | { mode: 'stopwatch' } | null;

export interface WorkoutStep {
  index: number;
  kind: StepKind;
  blockTitle: string;
  title: string;
  subtitle: string;
  detail?: string;
  cues: string[];
  timer: StepTimer;
  /** Rest/recovery steps start automatically and auto-advance when finished. */
  isRest: boolean;
  /** Groups steps belonging to the same exercise / run, for progress display. */
  itemKey: string;
  testId?: string;
  /** kg × reps logging for this set (gym exercises only). */
  log?: import('./setLog').LogSpec & { setIndex: number };
  /** The running on a shared day: one step that opens the run tracker. */
  tracker?: boolean;
  /** Running info for GPS display (run work steps only). */
  run?: {
    gpsSuitable: boolean;
    distanceM?: number;
    workSec?: number;
    targetPace?: { fastSecPerKm: number; slowSecPerKm: number };
    targetText?: string;
  };
}

function distanceOrTime(r: RunPrescription): string {
  if (r.distanceM) return `${r.distanceM} m`;
  if (r.durationSec) return r.durationSec >= 60 ? `${Math.round(r.durationSec / 60)} min` : `${r.durationSec} s`;
  return '';
}

const RECOVERY_LABEL: Record<RunPrescription['recoveryType'], string> = {
  walk: 'Walk',
  jog: 'Easy jog',
  standing: 'Rest',
  'walk-back': 'Walk back',
};

export function buildSteps(session: Session): WorkoutStep[] {
  const steps: Omit<WorkoutStep, 'index'>[] = [];

  session.warmUp.forEach((w, i) =>
    steps.push({
      kind: 'warmup',
      blockTitle: 'Warm-up',
      title: w.name,
      subtitle: w.durationSec ? `${Math.round(w.durationSec / 60)} min` : 'Tap Done when finished',
      detail: w.detail,
      cues: [],
      timer: w.durationSec ? { mode: 'countdown', seconds: w.durationSec } : null,
      isRest: false,
      itemKey: `warmup-${i}`,
    }),
  );

  session.blocks.forEach((b) => {
    // Supersets: one set of each exercise in turn (A1, A2, A3), then rest; repeat for each round.
    if (b.superset) {
      const exercises = b.items.filter((i): i is Extract<typeof i, { type: 'exercise' }> => i.type === 'exercise');
      const rounds = Math.max(...exercises.map((e) => e.sets));
      const roundRest = Math.max(60, ...exercises.map((e) => e.restSec));
      for (let r = 1; r <= rounds; r++) {
        exercises.forEach((item, idx) => {
          if (item.sets < r) return;
          const sides = item.holdSec && item.perSide ? ['Left side', 'Right side'] : [null];
          for (const side of sides) {
            steps.push({
              kind: 'set',
              blockTitle: b.title,
              title: item.name,
              subtitle: `${b.label ?? ''}${idx + 1} · Set ${r} of ${item.sets} · ${side ? `${side} · ${item.holdSec} s` : item.reps}`,
              detail: [item.suggestion ? shortSuggestion(item.suggestion) : undefined, item.effort].filter(Boolean).join(' · '),
              cues: item.cues,
              timer: item.holdSec ? { mode: 'countdown', seconds: item.holdSec } : null,
              isRest: false,
              itemKey: b.id,
              log: item.log && !side ? { ...item.log, setIndex: r - 1 } : undefined,
            });
          }
        });
        if (r < rounds) {
          steps.push({
            kind: 'rest',
            blockTitle: b.title,
            title: 'Rest',
            subtitle: `Next: round ${r + 1} of ${rounds} — ${exercises[0].name}`,
            cues: [],
            timer: { mode: 'countdown', seconds: roundRest },
            isRest: true,
            itemKey: b.id,
          });
        }
      }
      return;
    }
    b.items.forEach((item, itemIdx) => {
      const itemKey = `${b.id}-${itemIdx}`;
      if (item.type === 'exercise') {
        const sides = item.holdSec && item.perSide ? ['Left side', 'Right side'] : [null];
        for (let s = 1; s <= item.sets; s++) {
          for (const side of sides) {
            steps.push({
              kind: 'set',
              blockTitle: b.title,
              title: item.name,
              subtitle: `Set ${s} of ${item.sets} · ${side ? `${side} · ${item.holdSec} s` : item.reps}`,
              detail: [item.suggestion ? shortSuggestion(item.suggestion) : undefined, item.effort].filter(Boolean).join(' · '),
              cues: item.cues,
              timer: item.holdSec ? { mode: 'countdown', seconds: item.holdSec } : null,
              isRest: false,
              itemKey,
              log: item.log && !side ? { ...item.log, setIndex: s - 1 } : undefined,
            });
          }
          if (s < item.sets && item.restSec > 0) {
            steps.push({
              kind: 'rest',
              blockTitle: b.title,
              title: 'Rest',
              subtitle: `Next: ${item.name} — set ${s + 1} of ${item.sets}`,
              cues: [],
              timer: { mode: 'countdown', seconds: item.restSec },
              isRest: true,
              itemKey,
            });
          }
        }
      } else if (item.type === 'run') {
        const total = item.sets * item.repsPerSet;
        for (let s = 1; s <= item.sets; s++) {
          for (let r = 1; r <= item.repsPerSet; r++) {
            const setLabel = item.sets > 1 ? `Set ${s} of ${item.sets} · ` : '';
            steps.push({
              kind: 'run',
              blockTitle: b.title,
              title: item.name,
              subtitle: total > 1 ? `${setLabel}Rep ${r} of ${item.repsPerSet} · ${distanceOrTime(item)}` : distanceOrTime(item),
              detail: `${RUN_INTENSITY_LABEL[item.intensity]} — ${item.effortTarget}${item.target ? `\nTarget: ${item.target}` : ''}`,
              cues: [item.description, ...item.cues],
              timer: item.durationSec ? { mode: 'countdown', seconds: item.durationSec } : { mode: 'stopwatch' },
              isRest: false,
              itemKey,
              run: {
                gpsSuitable: item.gpsSuitable !== false,
                distanceM: item.distanceM,
                workSec: item.durationSec,
                targetPace: item.targetPace,
                targetText: item.target,
              },
            });
            const lastRepOfSet = r === item.repsPerSet;
            const lastSet = s === item.sets;
            if (!lastRepOfSet && item.recoverySec > 0) {
              steps.push({
                kind: 'rest',
                blockTitle: b.title,
                title: RECOVERY_LABEL[item.recoveryType],
                subtitle: `Next: rep ${r + 1} of ${item.repsPerSet}`,
                cues: [],
                timer: { mode: 'countdown', seconds: item.recoverySec },
                isRest: true,
                itemKey,
              });
            } else if (lastRepOfSet && lastSet && item.restAfterSec) {
              steps.push({
                kind: 'rest',
                blockTitle: b.title,
                title: 'Rest',
                subtitle: 'Next set coming up',
                detail: 'Walk and breathe. Get ready to go again.',
                cues: [],
                timer: { mode: 'countdown', seconds: item.restAfterSec },
                isRest: true,
                itemKey,
              });
            } else if (lastRepOfSet && !lastSet && item.setRecoverySec > 0) {
              steps.push({
                kind: 'rest',
                blockTitle: b.title,
                title: 'Set recovery',
                subtitle: `Next: set ${s + 1} of ${item.sets}`,
                detail: 'Walk and breathe. Get ready to go again.',
                cues: [],
                timer: { mode: 'countdown', seconds: item.setRecoverySec },
                isRest: true,
                itemKey,
              });
            }
          }
        }
      } else {
        steps.push({
          kind: 'test',
          blockTitle: b.title,
          title: item.name,
          subtitle: item.optional ? 'Optional test' : 'Test',
          detail: 'Write down your result — you will be able to record it when you finish.',
          cues: item.instructions,
          timer: null,
          isRest: false,
          itemKey,
          testId: item.testId,
        });
      }
    });
  });

  session.coolDown.forEach((c, i) =>
    steps.push({
      kind: 'cooldown',
      blockTitle: 'Cool-down',
      title: c.name,
      subtitle: c.durationSec ? `${Math.round(c.durationSec / 60)} min` : 'Complete, then tap Done',
      detail: c.detail,
      cues: [],
      timer: c.durationSec ? { mode: 'countdown', seconds: c.durationSec } : null,
      isRest: false,
      itemKey: `cooldown-${i}`,
    }),
  );

  return steps.map((s, index) => ({ ...s, index }));
}

// ---------- Progress state ----------

export interface ProgressState {
  stepIndex: number;
  completed: number[];
  skipped: number[];
  totalSteps: number;
}

export type ProgressAction =
  | { type: 'complete' }
  | { type: 'skip' }
  | { type: 'back' }
  | { type: 'skipRemainingOfItem'; steps: WorkoutStep[] };

const addUnique = (list: number[], n: number) => (list.includes(n) ? list : [...list, n]);
const remove = (list: number[], n: number) => list.filter((x) => x !== n);

/** Pure progression reducer. stepIndex === totalSteps means the workout is finished. */
export function progressReducer(state: ProgressState, action: ProgressAction): ProgressState {
  const { stepIndex, totalSteps } = state;
  if (action.type === 'back') {
    return { ...state, stepIndex: Math.max(0, stepIndex - 1) };
  }
  if (stepIndex >= totalSteps) return state;
  if (action.type === 'complete') {
    return {
      ...state,
      completed: addUnique(state.completed, stepIndex),
      skipped: remove(state.skipped, stepIndex),
      stepIndex: stepIndex + 1,
    };
  }
  if (action.type === 'skip') {
    // Skipping a rest is not counted as a skipped piece of work.
    return {
      ...state,
      skipped: state.completed.includes(stepIndex) ? state.skipped : addUnique(state.skipped, stepIndex),
      stepIndex: stepIndex + 1,
    };
  }
  // Skip the rest of the current exercise / run (e.g. "end this set early").
  const key = action.steps[stepIndex]?.itemKey;
  let next = stepIndex;
  let skipped = state.skipped;
  while (next < totalSteps && action.steps[next].itemKey === key) {
    if (!action.steps[next].isRest && !state.completed.includes(next)) skipped = addUnique(skipped, next);
    next++;
  }
  return { ...state, skipped, stepIndex: next };
}

/** Whether live GPS is worth offering for a session (outdoor running, not bike/mobility/gym-only). */
export function sessionSupportsGps(session: Session): boolean {
  if (session.category === 'recovery') return false;
  const items = session.blocks.flatMap((b) => b.items);
  const runningSession = ['interval', 'tempo', 'aerobic-capacity'].includes(session.category);
  const running = items.some((i) => i.type === 'run' && i.gpsSuitable !== false && (runningSession || (i.durationSec ?? 0) >= 60));
  const timeTrial = items.some((i) => i.type === 'test' && i.testId === 'time-trial-1200');
  return running || timeTrial;
}

export function countWork(steps: WorkoutStep[], indices: number[]): number {
  return indices.filter((i) => steps[i] && !steps[i].isRest).length;
}

export function isFinished(state: ProgressState): boolean {
  return state.stepIndex >= state.totalSteps;
}

// ---------- Timer maths ----------

/**
 * Timer state uses absolute timestamps so it stays accurate if the app is
 * backgrounded or the phone locks: when it comes back, the remaining time is
 * recalculated from the clock rather than from counted ticks.
 */
export interface TimerState {
  running: boolean;
  /** For countdowns: when it will hit zero (ms epoch) while running. */
  endsAt: number | null;
  /** For stopwatches: when it (re)started while running. */
  startedAt: number | null;
  /** Milliseconds banked while paused (remaining for countdowns, elapsed for stopwatches). */
  bankedMs: number;
}

export function initialTimer(timer: StepTimer): TimerState {
  return { running: false, endsAt: null, startedAt: null, bankedMs: timer?.mode === 'countdown' ? timer.seconds * 1000 : 0 };
}

export function startTimer(state: TimerState, timer: StepTimer, now: number): TimerState {
  if (state.running || !timer) return state;
  return timer.mode === 'countdown'
    ? { ...state, running: true, endsAt: now + state.bankedMs, startedAt: null }
    : { ...state, running: true, startedAt: now, endsAt: null };
}

export function pauseTimer(state: TimerState, timer: StepTimer, now: number): TimerState {
  if (!state.running || !timer) return state;
  return timer.mode === 'countdown'
    ? { running: false, endsAt: null, startedAt: null, bankedMs: Math.max(0, (state.endsAt ?? now) - now) }
    : { running: false, endsAt: null, startedAt: null, bankedMs: state.bankedMs + (now - (state.startedAt ?? now)) };
}

export function addTime(state: TimerState, ms: number): TimerState {
  return state.running && state.endsAt !== null
    ? { ...state, endsAt: state.endsAt + ms }
    : { ...state, bankedMs: state.bankedMs + ms };
}

/** Seconds to display: remaining for countdowns, elapsed for stopwatches. */
export function displayMs(state: TimerState, timer: StepTimer, now: number): number {
  if (!timer) return 0;
  if (timer.mode === 'countdown') {
    return state.running && state.endsAt !== null ? Math.max(0, state.endsAt - now) : state.bankedMs;
  }
  return state.running && state.startedAt !== null ? state.bankedMs + (now - state.startedAt) : state.bankedMs;
}

export function countdownDone(state: TimerState, timer: StepTimer, now: number): boolean {
  return timer?.mode === 'countdown' && state.running && displayMs(state, timer, now) <= 0;
}
