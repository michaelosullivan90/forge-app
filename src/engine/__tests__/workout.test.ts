import { describe, expect, test } from '@jest/globals';
import { buildProgramme } from '../programme';
import { GYM_ACCESS_EQUIPMENT } from '../pathway';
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
};

const programme = buildProgramme(profile);
const conditioning = programme.weeks[7].sessions.find((s) => s.session.slot === 'conditioning')!.session;

describe('step building', () => {
  const steps = buildSteps(conditioning);

  test('creates one step per running rep with recoveries between them', () => {
    const run = conditioning.blocks[0].items[0];
    if (run.type !== 'run') throw new Error('expected run');
    const runSteps = steps.filter((s) => s.kind === 'run');
    expect(runSteps).toHaveLength(run.sets * run.repsPerSet);
    // Recoveries: (reps-1) per set + (sets-1) set recoveries
    const rests = steps.filter((s) => s.isRest);
    expect(rests).toHaveLength(run.sets * (run.repsPerSet - 1) + (run.sets - 1));
    expect(runSteps[0].timer).toEqual({ mode: 'countdown', seconds: 15 });
  });

  test('distance-based reps use a stopwatch', () => {
    const speed = programme.weeks[2].sessions.find((s) => s.session.slot === 'speed-lower')!.session;
    const sprint = buildSteps(speed).find((s) => s.kind === 'run');
    expect(sprint?.timer).toEqual({ mode: 'stopwatch' });
  });

  test('indices are sequential', () => {
    steps.forEach((s, i) => expect(s.index).toBe(i));
  });

  test('test sessions include test steps with their test id', () => {
    const baseline = programme.weeks[0].sessions.find((s) => s.session.slot === 'conditioning')!.session;
    expect(buildSteps(baseline).some((s) => s.kind === 'test' && s.testId === 'bronco')).toBe(true);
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
    expect(countWork(steps, s.skipped)).toBe(steps.filter((x) => x.kind === 'run').length);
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
