/**
 * Session-aware run tracking (pure functions — no device APIs here).
 *
 * Reads a session and turns its running into a list of segments the tracker
 * follows live:
 *  - timed reps ("cover 92 m in 20 s"): end on the clock; distance covered is
 *    checked against the target;
 *  - distance reps ("6 × 400 m"): end the moment GPS passes the distance, with
 *    the finishing time interpolated between GPS fixes;
 *  - the 1200 m time trial: ends the run at exactly 1200 m and gives the time,
 *    200 m splits and MAS;
 *  - recoveries: end on the clock.
 * Without GPS, distance segments end with the Lap button instead.
 *
 * Segment times use the run's active clock, so pausing the run pauses the rep.
 */
import type { WorkoutStep } from './workout';
import type { RepRecord, RunPrescription, Session, TimeTrialRecord, WarmUpItem } from '@/types';
import { activeMs, timeAtDistance, type PaceRange, type RunState } from './gps';

export const TIME_TRIAL_ID = 'time-trial-1200';
export const TIME_TRIAL_M = 1200;
export const TT_SPLIT_M = 200;

export interface RunSegment {
  index: number;
  kind: 'work' | 'recover';
  /** e.g. "Set A · Rep 3 of 8", "Recover", "1200 m Time Trial". */
  title: string;
  /** e.g. "Cover 92 m in 20 s". */
  subtitle: string;
  /** What ends the segment. 'lap' = the athlete taps Lap. */
  endBy: 'time' | 'distance' | 'lap';
  durationSec?: number;
  /** Distance that ends the segment. */
  goalM?: number;
  /** Distance to reach within the time (timed reps). */
  targetM?: number;
  /** Time to beat for a distance rep. */
  targetSec?: number;
  targetPace?: PaceRange;
  timeTrial?: boolean;
  /** Shown during recoveries: what's next. */
  next?: string;
}

export interface RunPlan {
  warmUp: WarmUpItem[];
  segments: RunSegment[];
  coolDown: WarmUpItem[];
  hasTimeTrial: boolean;
}

const secText = (s: number) => (s >= 60 && s % 60 === 0 ? `${s / 60} min` : s >= 60 ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : `${s} s`);

function repSubtitle(r: RunPrescription): string {
  if (r.durationSec && r.targetDistanceM) return `Cover ${r.targetDistanceM} m in ${secText(r.durationSec)}`;
  if (r.distanceM && r.targetSec) return `${r.distanceM} m in ${secText(Math.round(r.targetSec))} or faster`;
  if (r.distanceM) return `${r.distanceM} m`;
  if (r.durationSec) return secText(r.durationSec);
  return 'Run, then tap Lap';
}

/** True when a session has running the tracker can follow (GPS-suitable runs or the 1200 m test). */
export function hasTrackableRunning(session: Session): boolean {
  return session.blocks.some((b) => b.items.some((i) => (i.type === 'run' && i.gpsSuitable !== false) || (i.type === 'test' && i.testId === TIME_TRIAL_ID)));
}

/** True when the session is only running (no gym or speed blocks) — the tracker runs the whole session. */
export function isRunOnlySession(session: Session): boolean {
  return hasTrackableRunning(session) && session.blocks.every((b) => b.items.every((i) => i.type === 'run' || (i.type === 'test' && i.testId === TIME_TRIAL_ID)));
}

/** Block ids the tracker covers (so the gym part of a shared day can skip them). */
export function runBlockIds(session: Session): string[] {
  return session.blocks.filter((b) => b.items.some((i) => (i.type === 'run' && i.gpsSuitable !== false) || (i.type === 'test' && i.testId === TIME_TRIAL_ID))).map((b) => b.id);
}

export function buildRunPlan(session: Session): RunPlan {
  const segments: Omit<RunSegment, 'index'>[] = [];
  let hasTimeTrial = false;
  for (const id of runBlockIds(session)) {
    const block = session.blocks.find((b) => b.id === id)!;
    for (const item of block.items) {
      if (item.type === 'test' && item.testId === TIME_TRIAL_ID) {
        hasTimeTrial = true;
        segments.push({ kind: 'work', title: '1200 m Time Trial', subtitle: 'Even pace — the clock stops at 1200 m', endBy: 'distance', goalM: TIME_TRIAL_M, timeTrial: true });
        continue;
      }
      if (item.type !== 'run' || item.gpsSuitable === false) continue;
      const total = item.sets * item.repsPerSet;
      const label = item.name.split(':')[0];
      for (let s = 1; s <= item.sets; s++) {
        for (let r = 1; r <= item.repsPerSet; r++) {
          const setLabel = item.sets > 1 ? `Set ${s} of ${item.sets} · ` : '';
          segments.push({
            kind: 'work',
            title: total > 1 ? `${label} · ${setLabel}Rep ${r} of ${item.repsPerSet}` : label,
            subtitle: repSubtitle(item),
            endBy: item.durationSec ? 'time' : item.distanceM ? 'distance' : 'lap',
            durationSec: item.durationSec,
            goalM: item.durationSec ? undefined : item.distanceM,
            targetM: item.durationSec ? item.targetDistanceM : undefined,
            targetSec: item.distanceM ? item.targetSec : undefined,
            targetPace: item.targetPace,
          });
          const lastRep = r === item.repsPerSet;
          const lastSet = s === item.sets;
          const rest = !lastRep ? item.recoverySec : !lastSet ? item.setRecoverySec : (item.restAfterSec ?? 0);
          if (rest > 0) segments.push({ kind: 'recover', title: !lastRep ? 'Recover' : 'Set recovery', subtitle: `${secText(rest)} — walk and breathe`, endBy: 'time', durationSec: rest });
        }
      }
    }
  }
  // Drop a trailing recovery; tell each recovery what's next.
  while (segments.length && segments[segments.length - 1].kind === 'recover') segments.pop();
  const indexed = segments.map((s, index) => ({ ...s, index }));
  indexed.forEach((s, i) => {
    if (s.kind === 'recover' && indexed[i + 1]) s.next = `${indexed[i + 1].title} · ${indexed[i + 1].subtitle}`;
  });
  return { warmUp: session.warmUp, segments: indexed, coolDown: session.coolDown, hasTimeTrial };
}

// ---------- Live progress ----------

export interface SegmentProgress {
  /** -1 before the first segment starts; segments.length when all done. */
  segIndex: number;
  segStartActiveMs: number;
  segStartDistanceM: number;
  /** Results for finished work segments. */
  reps: (RepRecord & { index: number })[];
  timeTrial: TimeTrialRecord | null;
  /** Elapsed active ms at each 200 m of the time trial. */
  ttMarks: number[];
  /** Untracked GPS time when the time trial started (to detect drop-outs during it). */
  ttUntrackedAtStart: number;
}

export const INITIAL_PROGRESS: SegmentProgress = { segIndex: -1, segStartActiveMs: 0, segStartDistanceM: 0, reps: [], timeTrial: null, ttMarks: [], ttUntrackedAtStart: 0 };

export const segElapsedMs = (p: SegmentProgress, run: RunState, now: number) => Math.max(0, activeMs(run, now) - p.segStartActiveMs);
export const segDistanceM = (p: SegmentProgress, run: RunState) => Math.max(0, run.distanceM - p.segStartDistanceM);

/** Starts the first segment (call when the run starts). */
export function beginSegments(plan: RunPlan, run: RunState, now: number): SegmentProgress {
  return startSegment(plan, { ...INITIAL_PROGRESS }, 0, run, activeMs(run, now));
}

function startSegment(plan: RunPlan, p: SegmentProgress, index: number, run: RunState, atActiveMs: number, atDistanceM = run.distanceM): SegmentProgress {
  const seg = plan.segments[index];
  return {
    ...p,
    segIndex: index,
    segStartActiveMs: atActiveMs,
    segStartDistanceM: atDistanceM,
    ttMarks: seg?.timeTrial ? [] : p.ttMarks,
    ttUntrackedAtStart: seg?.timeTrial ? run.untrackedMs : p.ttUntrackedAtStart,
  };
}

/** Whether a rep met its target. Null when it can't be judged (no GPS / no target). */
export function judgeRep(seg: RunSegment, sec: number, distanceM: number | null): boolean | null {
  if (seg.targetM !== undefined) return distanceM === null ? null : distanceM >= seg.targetM * 0.97; // within GPS error of the line
  if (seg.goalM !== undefined && seg.targetSec !== undefined) return distanceM === null ? null : sec <= seg.targetSec * 1.03;
  return null;
}

/**
 * Closes the current segment at `endActiveMs` / `endDistanceM` and moves to
 * the next one. Work segments are recorded; the time trial produces its result.
 */
export function closeSegment(plan: RunPlan, p: SegmentProgress, run: RunState, endActiveMs: number, endDistanceM: number, gps: boolean): SegmentProgress {
  const seg = plan.segments[p.segIndex];
  if (!seg) return p;
  const sec = Math.round((endActiveMs - p.segStartActiveMs) / 100) / 10;
  const dist = gps ? Math.round(Math.max(0, endDistanceM - p.segStartDistanceM)) : null;
  let next = p;
  if (seg.timeTrial) {
    const marks = [...p.ttMarks];
    const splitSec = marks.map((m, i) => Math.round((m - (i === 0 ? p.segStartActiveMs : marks[i - 1])) / 100) / 10);
    const lastMark = marks.length ? marks[marks.length - 1] : p.segStartActiveMs;
    if (gps && dist !== null && dist >= TIME_TRIAL_M - 1) splitSec.push(Math.round((endActiveMs - lastMark) / 100) / 10);
    next = {
      ...p,
      timeTrial: {
        distanceM: gps ? Math.min(TIME_TRIAL_M, dist ?? 0) : TIME_TRIAL_M,
        sec,
        splitSec: gps ? splitSec.slice(0, TIME_TRIAL_M / TT_SPLIT_M) : [],
        // Without GPS the runner taps the finish line themselves: hand-timed, so it counts.
        reliable: !gps || ((dist ?? 0) >= TIME_TRIAL_M - 1 && run.untrackedMs - p.ttUntrackedAtStart < 3000),
      },
    };
  } else if (seg.kind === 'work') {
    next = { ...p, reps: [...p.reps, { index: seg.index, title: seg.title, sec, distanceM: dist, targetM: seg.targetM ?? seg.goalM, targetSec: seg.targetSec, hit: judgeRep(seg, sec, dist) }] };
  }
  return startSegment(plan, next, p.segIndex + 1, run, endActiveMs, endDistanceM);
}

/** Distance (m) at a device time, interpolated between GPS samples (latest distance if outside them). */
export function distanceAtTime(run: RunState, t: number): number {
  const sm = run.samples;
  for (let i = 1; i < sm.length; i++) {
    const a = sm[i - 1];
    const b = sm[i];
    if (a.t <= t && b.t >= t) return b.t === a.t ? b.d : a.d + ((t - a.t) / (b.t - a.t)) * (b.d - a.d);
  }
  return run.distanceM;
}

/** Device time at which the run clock showed `active` ms (current running segment). */
function wallAtActive(run: RunState, active: number): number | null {
  return run.status === 'running' && run.segmentStart !== null ? run.segmentStart + (active - run.activeMsBanked) : null;
}

/** Active ms on the run clock at a device time (only valid inside the current running segment). */
function activeAt(run: RunState, t: number): number {
  return activeMs(run, Math.max(t, run.segmentStart ?? t));
}

export type TickEvent = 'segment-ended' | 'time-trial-finished' | 'all-done';

/**
 * Checks the current segment against the clock and GPS. Call on every GPS
 * fix and every display tick. Returns the new progress and what happened.
 * Never ends more than one segment per call (so every rep gets its moment).
 */
export function tick(plan: RunPlan, p: SegmentProgress, run: RunState, now: number, gps: boolean): { progress: SegmentProgress; event: TickEvent | null } {
  if (p.segIndex < 0 || p.segIndex >= plan.segments.length || run.status !== 'running') return { progress: p, event: null };
  const seg = plan.segments[p.segIndex];
  let progress = p;

  // Time trial: record each 200 m as it is passed (interpolated between fixes).
  if (seg.timeTrial && gps) {
    const marks = [...p.ttMarks];
    while (marks.length < TIME_TRIAL_M / TT_SPLIT_M - 1 && segDistanceM(p, run) >= (marks.length + 1) * TT_SPLIT_M) {
      const t = timeAtDistance(run, p.segStartDistanceM + (marks.length + 1) * TT_SPLIT_M);
      marks.push(t !== null ? activeAt(run, t) : activeMs(run, now));
    }
    if (marks.length !== p.ttMarks.length) progress = { ...p, ttMarks: marks };
  }

  if (seg.endBy === 'time' && seg.durationSec !== undefined) {
    const end = progress.segStartActiveMs + seg.durationSec * 1000;
    if (activeMs(run, now) >= end) {
      const wall = wallAtActive(run, end);
      const next = closeSegment(plan, progress, run, end, wall !== null ? distanceAtTime(run, wall) : run.distanceM, gps);
      return { progress: next, event: next.segIndex >= plan.segments.length ? 'all-done' : 'segment-ended' };
    }
  }
  if (seg.endBy === 'distance' && seg.goalM !== undefined && gps && segDistanceM(progress, run) >= seg.goalM) {
    const goal = progress.segStartDistanceM + seg.goalM;
    const t = timeAtDistance(run, goal);
    const endActive = t !== null ? activeAt(run, t) : activeMs(run, now);
    const next = closeSegment(plan, progress, run, endActive, goal, gps);
    return { progress: next, event: seg.timeTrial ? 'time-trial-finished' : next.segIndex >= plan.segments.length ? 'all-done' : 'segment-ended' };
  }
  return { progress, event: null };
}

/** Lap / Next: ends the current segment now (manual distance reps, or skipping a recovery). */
export function lap(plan: RunPlan, p: SegmentProgress, run: RunState, now: number, gps: boolean): SegmentProgress {
  if (p.segIndex < 0 || p.segIndex >= plan.segments.length) return p;
  return closeSegment(plan, p, run, activeMs(run, now), run.distanceM, gps);
}

/** "14 of 16 reps on target" style summary. */
export function repSummary(reps: RepRecord[]): { judged: number; hit: number } {
  const judged = reps.filter((r) => r.hit !== null);
  return { judged: judged.length, hit: judged.filter((r) => r.hit).length };
}

/**
 * Steps for a shared day (e.g. Intervals + Upper Body): the running blocks are
 * folded into one step that opens the run tracker, so the run is tracked there
 * (live distance, speed, auto-stops) and the gym part stays in the workout player.
 */
export function stepsWithRunTracker(session: Session, steps: WorkoutStep[]): WorkoutStep[] {
  const ids = runBlockIds(session);
  if (!ids.length) return steps;
  const titles = new Set(session.blocks.filter((b) => ids.includes(b.id)).map((b) => b.title));
  const out: Omit<WorkoutStep, 'index'>[] = [];
  let added = false;
  for (const { index: _i, ...st } of steps) {
    const isRun = st.kind !== 'warmup' && st.kind !== 'cooldown' && titles.has(st.blockTitle);
    if (!isRun) {
      out.push(st);
      continue;
    }
    if (added) continue;
    added = true;
    out.push({
      kind: 'run',
      tracker: true,
      blockTitle: 'Running',
      title: [...titles].join(' + '),
      subtitle: 'Tracked in the run tracker',
      cues: [],
      timer: null,
      isRest: false,
      itemKey: 'run-tracker',
    });
  }
  return out.map((st, index) => ({ ...st, index }));
}
