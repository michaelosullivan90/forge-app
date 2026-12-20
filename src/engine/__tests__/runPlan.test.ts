import { describe, expect, test } from '@jest/globals';
import type { CustomSession, RunPrescription, Session } from '@/types';
import { addPoint, currentSpeedMps, formatKmh, INITIAL_RUN, pauseRun, resumeRun, startRun, summarise, type RunState } from '../gps';
import { beginSegments, buildRunPlan, hasTrackableRunning, isRunOnlySession, lap, repSummary, stepsWithRunTracker, tick, type RunPlan, type SegmentProgress } from '../runPlan';
import { customToSession } from '../custom';
import { planInputFor } from '../pathway';
import { planItemToSession } from '../sessionAdapter';
import { coreItem, MAS_TEST_ITEM, runItem } from '../weekPlan';
import { combineDay } from '../elite';
import { buildSteps } from '../workout';
import { baseProfile } from '../testFixtures';

const ctx = { week: 3, phaseName: 'Block 1', theme: '', positionTitle: '', positionWhy: '' };
const ttSession = planItemToSession(MAS_TEST_ITEM('No 1200 m result yet.'), ctx);
const intervalSession = planItemToSession(runItem('interval', 'interval', 'Running', planInputFor(baseProfile, 3, 4).input, false)!, ctx);
const M_PER_DEG = 111_195;

/** Runs in a straight line at `speed` m/s, one fix a second, feeding the tracker like the device would. */
function simulate(plan: RunPlan, speed: number | ((sec: number) => number), seconds: number, opts: { start?: number } = {}) {
  const t0 = opts.start ?? 1_000_000;
  let run: RunState = startRun(INITIAL_RUN, t0);
  let progress: SegmentProgress = beginSegments(plan, run, t0);
  const events: { t: number; event: string }[] = [];
  let dist = 0;
  for (let s = 0; s <= seconds; s++) {
    const t = t0 + s * 1000;
    if (s > 0) dist += typeof speed === 'number' ? speed : speed(s);
    run = addPoint(run, { latitude: 53 + dist / M_PER_DEG, longitude: -6.3, accuracy: 5, speed: typeof speed === 'number' ? speed : speed(s), timestamp: t });
    const r = tick(plan, progress, run, t, true);
    progress = r.progress;
    if (r.event) events.push({ t: s, event: r.event });
    if (r.event === 'time-trial-finished' || r.event === 'all-done') break;
  }
  return { run, progress, events };
}

describe('reading the session', () => {
  test('the 1200 m test becomes one segment that ends at 1200 m', () => {
    const plan = buildRunPlan(ttSession);
    expect(plan.hasTimeTrial).toBe(true);
    expect(plan.segments).toHaveLength(1);
    expect(plan.segments[0]).toMatchObject({ endBy: 'distance', goalM: 1200, timeTrial: true });
    expect(isRunOnlySession(ttSession)).toBe(true);
  });

  test('interval sessions become timed reps with a distance target, and recoveries', () => {
    const plan = buildRunPlan(intervalSession);
    const work = plan.segments.filter((s) => s.kind === 'work');
    const items = intervalSession.blocks.flatMap((b) => b.items).filter((i): i is RunPrescription => i.type === 'run');
    expect(work).toHaveLength(items.reduce((n, i) => n + i.sets * i.repsPerSet, 0));
    expect(work[0]).toMatchObject({ endBy: 'time', durationSec: items[0].durationSec, targetM: items[0].targetDistanceM });
    expect(work[0].subtitle).toMatch(/^Cover \d+ m in \d+ s$/);
    expect(plan.segments[1].kind).toBe('recover');
    expect(plan.segments[plan.segments.length - 1].kind).toBe('work');
    expect(plan.segments.filter((s) => s.kind === 'recover').every((s) => s.next)).toBe(true);
  });

  test('your own distance reps end on distance, with a time to beat from % MAS', () => {
    const cs: CustomSession = { id: 'c', name: '400s', type: 'run', exercises: [], runs: [{ sets: 1, reps: 3, distanceM: 400, recoverySec: 60, setRecoverySec: 0, percentMas: 100 }], createdAt: '' };
    const plan = buildRunPlan(customToSession(cs, ctx, 4, 'w3-c'));
    expect(plan.segments.map((s) => s.kind)).toEqual(['work', 'recover', 'work', 'recover', 'work']);
    expect(plan.segments[0]).toMatchObject({ endBy: 'distance', goalM: 400, targetSec: 100 });
  });

  test('a shared day only tracks its running blocks', () => {
    const upper = planItemToSession(coreItem('upper', 'upper-body-pump', 'Upper', 45, 3), ctx);
    const day = combineDay([intervalSession, upper]);
    expect(hasTrackableRunning(day)).toBe(true);
    expect(isRunOnlySession(day)).toBe(false);
    expect(buildRunPlan(day).segments.filter((s) => s.kind === 'work').length).toBe(buildRunPlan(intervalSession).segments.filter((s) => s.kind === 'work').length);
  });

  test('on a shared day the workout player folds the running into one run-tracker step', () => {
    const upper = planItemToSession(coreItem('upper', 'upper-body-pump', 'Upper', 45, 3), ctx);
    const day = combineDay([intervalSession, upper]);
    const all = buildSteps(day);
    const steps = stepsWithRunTracker(day, all);
    expect(steps.filter((s) => s.tracker).length).toBe(1);
    expect(steps.filter((s) => s.kind === 'run' && !s.tracker).length).toBe(0);
    expect(steps.filter((s) => s.kind === 'set').length).toBe(all.filter((s) => s.kind === 'set').length);
    expect(steps.map((s) => s.index)).toEqual(steps.map((_, i) => i));
  });
});

describe('1200 m time trial', () => {
  test('stops at exactly 1200 m with the interpolated time, 200 m splits and max speed', () => {
    const plan = buildRunPlan(ttSession);
    const { run, progress, events } = simulate(plan, 4.5, 400);
    expect(events).toEqual([{ t: 267, event: 'time-trial-finished' }]);
    const tt = progress.timeTrial!;
    expect(tt.distanceM).toBe(1200);
    expect(tt.sec).toBeCloseTo(1200 / 4.5, 0); // 266.7 s, not rounded up to the next fix
    expect(tt.splitSec).toHaveLength(6);
    tt.splitSec.forEach((s) => expect(s).toBeCloseTo(200 / 4.5, 0));
    expect(tt.reliable).toBe(true);
    expect(run.maxSpeedMps).toBeCloseTo(4.5, 1);
    expect(formatKmh(run.maxSpeedMps)).toBe('16.2');
  });

  test('a faster finish shows in the splits and max speed', () => {
    const plan = buildRunPlan(ttSession);
    const { run, progress } = simulate(plan, (s) => (s > 200 ? 6 : 4.5), 400);
    const sp = progress.timeTrial!.splitSec;
    expect(sp[5]).toBeLessThan(sp[0]);
    expect(run.maxSpeedMps).toBeCloseTo(6, 1);
  });

  test('a GPS drop-out during the trial marks the time as unreliable', () => {
    const plan = buildRunPlan(ttSession);
    const t0 = 1_000_000;
    let run = startRun(INITIAL_RUN, t0);
    let progress = beginSegments(plan, run, t0);
    let dist = 0;
    for (let s = 0; s <= 400; s++) {
      dist += s > 0 ? 4.5 : 0;
      if (s > 100 && s < 130) continue; // phone locked: no fixes
      run = addPoint(run, { latitude: 53 + dist / M_PER_DEG, longitude: -6.3, accuracy: 5, speed: 4.5, timestamp: t0 + s * 1000 });
      const r = tick(plan, progress, run, t0 + s * 1000, true);
      progress = r.progress;
      if (r.event) break;
    }
    expect(progress.timeTrial?.reliable).toBe(false);
  });

  test('without GPS the runner taps the finish line: hand-timed, the full 1200 m', () => {
    const plan = buildRunPlan(ttSession);
    const t0 = 1_000_000;
    const run = startRun(INITIAL_RUN, t0);
    const progress = lap(plan, beginSegments(plan, run, t0), run, t0 + 255_000, false);
    expect(progress.timeTrial).toMatchObject({ distanceM: 1200, sec: 255, reliable: true, splitSec: [] });
  });
});

describe('reps follow the session', () => {
  test('timed reps end on the clock and are judged against the target distance', () => {
    const plan = buildRunPlan(intervalSession);
    const first = plan.segments[0];
    const needed = first.targetM! / first.durationSec!;
    const fast = simulate(plan, needed * 1.1, first.durationSec! + 2);
    expect(fast.events[0]).toEqual({ t: first.durationSec, event: 'segment-ended' });
    expect(fast.progress.reps[0].hit).toBe(true);
    expect(fast.progress.reps[0].sec).toBe(first.durationSec);
    const slow = simulate(plan, needed * 0.8, first.durationSec! + 2);
    expect(slow.progress.reps[0].hit).toBe(false);
    expect(slow.progress.segIndex).toBe(1); // now recovering
  });

  test('pausing the run pauses the rep', () => {
    const plan = buildRunPlan(intervalSession);
    const t0 = 5_000_000;
    let run = startRun(INITIAL_RUN, t0);
    let progress = beginSegments(plan, run, t0);
    run = pauseRun(run, t0 + 5000);
    expect(tick(plan, progress, run, t0 + 60_000, true).event).toBeNull();
    run = resumeRun(run, t0 + 60_000);
    const dur = plan.segments[0].durationSec! * 1000;
    expect(tick(plan, progress, run, t0 + 60_000 + dur - 5000 - 100, true).event).toBeNull();
    const r = tick(plan, progress, run, t0 + 60_000 + dur - 5000 + 10, true);
    expect(r.event).toBe('segment-ended');
    progress = r.progress;
    expect(progress.reps[0].sec).toBe(plan.segments[0].durationSec);
  });

  test('distance reps end when GPS passes the distance', () => {
    const cs: CustomSession = { id: 'c', name: '400s', type: 'run', exercises: [], runs: [{ sets: 1, reps: 2, distanceM: 400, recoverySec: 60, setRecoverySec: 0, percentMas: 100 }], createdAt: '' };
    const plan = buildRunPlan(customToSession(cs, ctx, 4, 'w3-c'));
    const { progress, events } = simulate(plan, 5, 400);
    expect(events.map((e) => e.event)).toEqual(['segment-ended', 'segment-ended', 'all-done']);
    expect(progress.reps.map((r) => r.sec)).toEqual([80, 80]);
    expect(progress.reps.every((r) => r.hit)).toBe(true);
    expect(repSummary(progress.reps)).toEqual({ judged: 2, hit: 2 });
  });

  test('without GPS, distance reps end with Lap and are not judged', () => {
    const cs: CustomSession = { id: 'c', name: '400s', type: 'run', exercises: [], runs: [{ sets: 1, reps: 1, distanceM: 400, recoverySec: 0, setRecoverySec: 0 }], createdAt: '' };
    const plan = buildRunPlan(customToSession(cs, ctx, null, 'w3-c'));
    const t0 = 1000;
    const run = startRun(INITIAL_RUN, t0);
    const p = beginSegments(plan, run, t0);
    expect(tick(plan, p, run, t0 + 500_000, false).event).toBeNull();
    const after = lap(plan, p, run, t0 + 95_000, false);
    expect(after.reps[0]).toMatchObject({ sec: 95, distanceM: null, hit: null });
  });
});

describe('speed and route', () => {
  test('live speed in km/h, route kept, summary carries max speed and route', () => {
    const plan = buildRunPlan(ttSession);
    const { run } = simulate(plan, 5, 60);
    expect(formatKmh(currentSpeedMps(run, run.lastFixAt!))).toBe('18.0');
    expect(run.path.length).toBeGreaterThan(30);
    const sum = summarise(run, run.lastFixAt!);
    expect(sum.maxSpeedMps).toBeCloseTo(5, 1);
    expect(sum.path!.length).toBeLessThanOrEqual(400);
  });
});

// Keep the Session type import used (documentation of what the tracker reads).
export type _S = Session;
