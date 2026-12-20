import { describe, expect, test } from '@jest/globals';
import { buildProgramme } from '../programme';
import { GYM_ACCESS_EQUIPMENT, planInputFor } from '../pathway';
import { planItemToSession } from '../sessionAdapter';
import { runItem } from '../weekPlan';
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
  startTimer,
  type ProgressState,
} from '../workout';
import type { Profile } from '@/types';
import { formatDuration, parseDuration, programmePosition, weekdayOf, mondayOf } from '@/utils/date';

const profile: Profile = {
  name: '',
  sport: 'hurling',
  position: 'half-back-line',
  experience: 'intermediate',
  fitnessLevel: 'high',
  goal: 'all-round',
  pathway: 'performance',
  gymAccess: 'full-gym',
  equipment: GYM_ACCESS_EQUIPMENT['full-gym'],
  trainingDays: [0, 2, 4, 5],
  limitations: [],
  limitationNotes: '',
  startDate: '2026-01-05',
  createdAt: '',
  runningBase: 'high',
  clubTrainingDays: [],
  preferredSessions: 4,
  wants: [],
  maxSpeedMps: null,
};

const programme = buildProgramme(profile, { mas: 4 });
const sessionFor = (w: number, slot: string) => programme.weeks[w - 1].sessions.find((s) => (s.session.parts ?? [s.session.slot]).includes(slot as never))!.session;
// The interval session on its own (in the plan it may share a day with a gym session).
const interval = planItemToSession(runItem('interval', 'interval', 'Running', planInputFor(profile, 2, 4).input, false)!, {
  week: 2,
  phaseName: 'Block 1',
  theme: '',
  positionTitle: '',
  positionWhy: '',
});
const conditioning = interval;

describe('step building', () => {
  const steps = buildSteps(interval);

  test('one step per running rep, recoveries between reps and rest between sets', () => {
    const items = interval.blocks.flatMap((b) => b.items).filter((i) => i.type === 'run');
    const totalReps = items.reduce((n, i) => n + (i.type === 'run' ? i.repsPerSet : 0), 0);
    expect(steps.filter((s) => s.kind === 'run')).toHaveLength(totalReps);
    const between = items.reduce((n, i) => n + (i.type === 'run' ? i.repsPerSet - 1 : 0), 0);
    expect(steps.filter((s) => s.isRest)).toHaveLength(between + (items.length - 1));
    expect(steps.find((s) => s.kind === 'run')?.timer).toEqual({ mode: 'countdown', seconds: 20 });
    expect(steps.find((s) => s.kind === 'run')?.run?.targetText).toMatch(/Cover 90 m/);
  });

  test('supersets alternate exercises each round, then rest', () => {
    const strength = sessionFor(3, 'strength');
    const sSteps = buildSteps(strength);
    const a = sSteps.filter((s) => s.blockTitle.startsWith('Superset A'));
    expect(a.map((s) => (s.isRest ? 'rest' : s.subtitle.split(' ·')[0]))).toEqual(['A1', 'A2', 'rest', 'A1', 'A2', 'rest', 'A1', 'A2']);
  });

  test('running warm-up is a tick-off checklist with no timers', () => {
    const warm = steps.filter((s) => s.kind === 'warmup');
    expect(warm.map((s) => s.title)).toEqual(['Warm-up flow', 'A-march', 'A-skip', 'High knees', 'Build-ups']);
    expect(warm.every((s) => s.timer === null)).toBe(true);
  });

  test('indices are sequential', () => {
    steps.forEach((s, i) => expect(s.index).toBe(i));
  });

  test('test sessions include test steps with their test id', () => {
    expect(buildSteps(sessionFor(1, 'strength')).some((s) => s.kind === 'test' && s.testId === 'front-squat-3rm')).toBe(true);
    const noMas = buildProgramme(profile).weeks[1].sessions.find((s) => (s.session.parts ?? [s.session.slot]).includes('mas-test'))!.session;
    expect(buildSteps(noMas).some((s) => s.kind === 'test' && s.testId === 'time-trial-1200')).toBe(true);
  });
});

describe('workout progression', () => {
  const steps = buildSteps(conditioning);
  const start: ProgressState = { stepIndex: 0, completed: [], skipped: [], totalSteps: steps.length };

  test('complete and skip advance and record', () => {
    let s = progressReducer(start, { type: 'complete' });
    s = progressReducer(s, { type: 'skip' });
    expect(s.stepIndex).toBe(2);
    expect(s.completed).toEqual([0]);
    expect(s.skipped).toEqual([1]);
  });

  test('going back and completing again never duplicates a record', () => {
    let s = progressReducer(start, { type: 'complete' });
    s = progressReducer(s, { type: 'back' });
    s = progressReducer(s, { type: 'complete' });
    expect(s.completed).toEqual([0]);
  });

  test('cannot advance past the end, and back stops at zero', () => {
    let s: ProgressState = { ...start, stepIndex: steps.length };
    s = progressReducer(s, { type: 'complete' });
    expect(s.stepIndex).toBe(steps.length);
    expect(isFinished(s)).toBe(true);
    expect(progressReducer(start, { type: 'back' }).stepIndex).toBe(0);
  });

  test('skip remaining of an item jumps to the next item', () => {
    const first = steps.findIndex((x) => x.kind === 'run');
    const s = progressReducer({ ...start, stepIndex: first }, { type: 'skipRemainingOfItem', steps });
    expect(steps[s.stepIndex]?.itemKey).not.toBe(steps[first].itemKey);
    expect(countWork(steps, s.skipped)).toBe(steps.filter((x) => x.kind === 'run' && x.itemKey === steps[first].itemKey).length);
  });
});

describe('timer', () => {
  const timer = { mode: 'countdown' as const, seconds: 30 };

  test('countdown counts down from wall clock time', () => {
    let t = startTimer(initialTimer(timer), timer, 1_000);
    expect(displayMs(t, timer, 11_000)).toBe(20_000);
    expect(countdownDone(t, timer, 31_000)).toBe(true);
    t = pauseTimer(t, timer, 21_000);
    expect(t.running).toBe(false);
    expect(displayMs(t, timer, 99_000)).toBe(10_000); // paused: time does not move
    t = startTimer(t, timer, 100_000);
    expect(displayMs(t, timer, 105_000)).toBe(5_000);
  });

  test('add time extends a running countdown', () => {
    const t = addTime(startTimer(initialTimer(timer), timer, 0), 15_000);
    expect(displayMs(t, timer, 0)).toBe(45_000);
  });

  test('stopwatch accumulates across pauses', () => {
    const sw = { mode: 'stopwatch' as const };
    let t = startTimer(initialTimer(sw), sw, 0);
    t = pauseTimer(t, sw, 3_000);
    t = startTimer(t, sw, 10_000);
    expect(displayMs(t, sw, 12_000)).toBe(5_000);
  });
});

describe('date utilities', () => {
  test('programme position', () => {
    expect(programmePosition('2026-01-05', '2026-01-05')).toEqual({ week: 1, weekday: 0 });
    expect(programmePosition('2026-01-05', '2026-01-18')).toEqual({ week: 2, weekday: 6 });
    expect(programmePosition('2026-01-05', '2026-01-04').week).toBe(0);
  });
  test('weekday and monday', () => {
    expect(weekdayOf('2026-10-22')).toBe(3); // Thursday
    expect(mondayOf('2026-10-22')).toBe('2026-10-19');
  });
  test('duration parsing and formatting', () => {
    expect(parseDuration('5:12')).toBe(312);
    expect(parseDuration('312')).toBe(312);
    expect(parseDuration('5:72')).toBeNull();
    expect(parseDuration('abc')).toBeNull();
    expect(formatDuration(312)).toBe('5:12');
  });
});
