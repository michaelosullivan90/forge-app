import { describe, expect, test } from '@jest/globals';
import type { CheckIn, Completion, Profile, RunPrescription, Session, TestResult } from '@/types';
import { buildProgramme } from '../programme';
import { latestMas, masFromTimeTrial } from '../targets';
import { progressionAdvice } from '../adaptation';
import { evaluateCheckIn } from '../wellness';
import { plyoStage } from '@/data/strength';
import { positionProfile } from '@/data/positions';
import { baseProfile } from '../testFixtures';

const P = (o: Partial<Profile>): Profile => ({ ...baseProfile, ...o });
const runs = (s: Session) => s.blocks.flatMap((b) => b.items).filter((i): i is RunPrescription => i.type === 'run');
const session = (p: Profile, week: number, slot: string, mas: number | null = null) =>
  buildProgramme(p, { mas }).weeks[week - 1].sessions.find((s) => s.session.slot === slot)!.session;
const condReps = (p: Profile, w: number) => runs(session(p, w, 'conditioning')).reduce((n, r) => n + r.sets * r.repsPerSet, 0);
const speedReps = (p: Profile, w: number) =>
  runs(session(p, w, 'speed-lower')).filter((r) => r.libraryId === 'acceleration' || r.libraryId === 'max-speed').reduce((n, r) => n + r.sets * r.repsPerSet, 0);

describe('position-specific emphasis (Gaelic football)', () => {
  test('midfielders get more aerobic interval volume than full-forwards', () => {
    expect(condReps(P({ position: 'midfield' }), 4)).toBeGreaterThan(condReps(P({ position: 'full-forward-line' }), 4));
  });

  test('full-forwards get extra speed reps', () => {
    expect(speedReps(P({ position: 'full-forward-line' }), 5)).toBeGreaterThan(speedReps(P({ position: 'midfield' }), 5));
  });

  test('full-backs get deceleration / change-of-direction work', () => {
    const s = session(P({ position: 'full-back-line' }), 4, 'speed-lower');
    expect(runs(s).some((r) => r.libraryId === 'change-of-direction')).toBe(true);
    const mid = session(P({ position: 'midfield' }), 4, 'speed-lower');
    expect(runs(mid).some((r) => r.libraryId === 'change-of-direction')).toBe(false);
  });

  test('half lines get an extra repeated-effort set in week 9', () => {
    const half = runs(session(P({ position: 'half-forward-line' }), 9, 'conditioning'))[0];
    const full = runs(session(P({ position: 'full-forward-line' }), 9, 'conditioning'))[0];
    expect(half.sets).toBeGreaterThan(full.sets);
  });

  test('goalkeepers get much lower conditioning volume and explosive work later', () => {
    expect(condReps(P({ position: 'goalkeeper' }), 3)).toBeLessThan(condReps(P({ position: 'midfield' }), 3));
    expect(runs(session(P({ position: 'goalkeeper' }), 8, 'conditioning'))[0].libraryId).toBe('gk-explosive');
  });

  test('position changes emphasis but keeps the shared foundation', () => {
    const gk = session(P({ position: 'goalkeeper' }), 5, 'speed-lower');
    const mid = session(P({ position: 'midfield' }), 5, 'speed-lower');
    const lifts = (s: Session) => s.blocks.find((b) => b.id === 'strength')!.items.map((i) => (i.type === 'exercise' ? i.exerciseId : ''));
    expect(lifts(gk)).toEqual(lifts(mid));
  });

  test('every position is labelled with its evidence level', () => {
    for (const pos of ['goalkeeper', 'full-back-line', 'half-back-line', 'midfield', 'half-forward-line', 'full-forward-line'] as const) {
      expect(positionProfile('football', pos).evidenceNote.length).toBeGreaterThan(5);
      expect(positionProfile('hurling', pos).evidence.length).toBeGreaterThan(0);
    }
  });

  test('hurling differences are smaller than football differences', () => {
    const spread = (sport: 'football' | 'hurling') =>
      positionProfile(sport, 'midfield').conditioningVolume - positionProfile(sport, 'full-forward-line').conditioningVolume;
    expect(spread('hurling')).toBeLessThan(spread('football'));
  });

  test('hurlers get shoulder and grip accessories', () => {
    const ids = buildProgramme(P({ sport: 'hurling' })).weeks[1].sessions.flatMap((s) =>
      s.session.blocks.flatMap((b) => b.items.map((i) => (i.type === 'exercise' ? i.exerciseId : ''))),
    );
    expect(ids).toEqual(expect.arrayContaining(['band-external-rotation', 'farmer-carry']));
  });
});

describe('plyometric gating', () => {
  const ctx = (o: Partial<{ week: number; experience: Profile['experience']; pathway: Profile['pathway'] }>) =>
    ({ week: 1, experience: 'intermediate', pathway: 'performance', ...o }) as Parameters<typeof plyoStage>[0];

  test('everyone starts with landing skills', () => {
    expect(plyoStage(ctx({ week: 1 }))).toBe(1);
  });
  test('reactive plyometrics only for Performance, non-novice athletes later in the block', () => {
    expect(plyoStage(ctx({ week: 8 }))).toBe(3);
    expect(plyoStage(ctx({ week: 8, pathway: 'club' }))).toBe(2);
    expect(plyoStage(ctx({ week: 8, experience: 'novice' }))).toBe(2);
    expect(plyoStage(ctx({ week: 5, experience: 'novice' }))).toBe(1);
  });
  test('plyometric blocks state their contact count', () => {
    const s = session(baseProfile, 2, 'speed-lower');
    expect(s.blocks.find((b) => b.id === 'plyo')?.note).toMatch(/\d+ ground contacts/);
  });
});

describe('personal running targets', () => {
  const tt = (value: number, date: string): TestResult => ({ id: date, testId: 'time-trial-2km', date, value, notes: '', createdAt: `${date}T10:00:00Z` });

  test('MAS is estimated from a 2 km time trial', () => {
    expect(masFromTimeTrial(480)).toBeCloseTo(4.17, 2); // 8:00
    expect(masFromTimeTrial(60)).toBeNull(); // implausible
  });

  test('latest valid time trial is used', () => {
    expect(latestMas([tt(500, '2026-01-05'), tt(470, '2026-02-10')])).toBeCloseTo(2000 / 470, 3);
    expect(latestMas([])).toBeNull();
  });

  test('tempo stays effort-based (judged against sprint speed, not MAS)', () => {
    expect(runs(session(baseProfile, 2, 'conditioning', 4.4))[0].target).toBeUndefined();
  });

  test('midfield aerobic emphasis is applied once, not doubled', () => {
    const mid = runs(session(P({ position: 'midfield' }), 4, 'conditioning'))[0].repsPerSet;
    const std = runs(session(P({ position: 'half-back-line', }), 4, 'conditioning'))[0].repsPerSet;
    expect(mid - std).toBeLessThanOrEqual(1);
  });

  test('targets appear in interval sessions only when MAS is known', () => {
    const mas = 2000 / 480;
    expect(runs(session(baseProfile, 4, 'conditioning', mas))[0].target).toMatch(/Cover about \d+–\d+ m/);
    expect(runs(session(baseProfile, 4, 'conditioning'))[0].target).toBeUndefined();
    expect(runs(session(baseProfile, 7, 'conditioning', mas))[0].target).toMatch(/m per rep/);
  });
});

describe('progression advice (response-based)', () => {
  const programme = buildProgramme(baseProfile);
  const week2 = programme.weeks[1].sessions;
  const today = '2026-01-18'; // Sunday of week 2
  const completion = (sessionId: string, rpe: number, date: string): Completion => ({
    sessionId, plannedSessionId: sessionId, completedAt: `${date}T18:00:00Z`, date, rpe, durationMin: 50, stepsCompleted: 10, stepsSkipped: 0, notes: '',
  });
  const allWeek1 = Object.fromEntries(programme.weeks[0].sessions.map((s) => [s.session.id, completion(s.session.id, 7, '2026-01-06')]));
  const checkIn = (date: string, recovery: boolean): CheckIn => ({
    date,
    answers: { sleep: 3, fatigue: 3, soreness: 3, stress: 3, mood: 3, readiness: 3, pain: 'none', recentLoad: 'light', illness: 'none' },
    createdAt: date,
    plannedSessionId: null,
    recommendation: recovery
      ? evaluateCheckIn({ answers: { sleep: 1, fatigue: 5, soreness: 5, stress: 3, mood: 3, readiness: 1, pain: 'none', recentLoad: 'light', illness: 'none' }, plannedIntensity: 'high' })
      : evaluateCheckIn({ answers: { sleep: 4, fatigue: 2, soreness: 2, stress: 2, mood: 4, readiness: 4, pain: 'none', recentLoad: 'light', illness: 'none' }, plannedIntensity: 'high' }),
    choice: null,
  });
  const advise = (completions: Record<string, Completion>, checkIns: Record<string, CheckIn> = {}) =>
    progressionAdvice({ profile: baseProfile, programme, completions, checkIns, today, currentWeek: 2 });

  test('on-target ratings → progress', () => {
    const c = { ...allWeek1, ...Object.fromEntries(week2.slice(0, 2).map((s) => [s.session.id, completion(s.session.id, s.session.targetRpe[1], '2026-01-14')])) };
    expect(advise(c).status).toBe('progress');
  });

  test('sessions much harder than intended → hold', () => {
    const c = { ...allWeek1, ...Object.fromEntries(week2.slice(0, 2).map((s) => [s.session.id, completion(s.session.id, 10, '2026-01-14')])) };
    const a = advise(c);
    expect(a.status).toBe('hold');
    expect(a.reasons[0]).toMatch(/harder than intended/);
  });

  test('low adherence last week → hold', () => {
    const c = Object.fromEntries(week2.slice(0, 2).map((s) => [s.session.id, completion(s.session.id, 6, '2026-01-14')]));
    expect(advise(c).status).toBe('hold');
  });

  test('repeated recovery check-ins → reduce', () => {
    expect(advise(allWeek1, { '2026-01-15': checkIn('2026-01-15', true), '2026-01-16': checkIn('2026-01-16', true) }).status).toBe('reduce');
  });

  test('not enough data → insufficient, never a guess', () => {
    expect(advise(allWeek1).status).toBe('insufficient');
  });
});
