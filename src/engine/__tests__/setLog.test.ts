import { describe, expect, test } from '@jest/globals';
import { buildProgramme } from '../programme';
import { GYM_ACCESS_EQUIPMENT } from '../pathway';
import { buildSteps } from '../workout';
import { entryFromInputs, formatSet, parseNumber, previousSets, recommendSet, type LogSpec } from '../setLog';
import type { Completion, Profile } from '@/types';
import { baseProfile } from '../testFixtures';

const spec: LogSpec = { key: 'goblet-squat', repRange: [6, 8], increment: 2.5, bodyweight: false, startKg: null };

describe('set recommendations (same set, last time)', () => {
  test('hit the top of the range → add the increment, reps back to the bottom', () => {
    const r = recommendSet(spec, 0, [{ weightKg: 40, reps: 8 }]);
    expect(r.weightKg).toBe(42.5);
    expect(r.reps).toBe(6);
  });
  test('inside the range → same weight, one more rep', () => {
    const r = recommendSet(spec, 1, [{ weightKg: 40, reps: 8 }, { weightKg: 40, reps: 7 }]);
    expect(r).toMatchObject({ weightKg: 40, reps: 8 });
  });
  test('below the range → same weight, aim for the bottom', () => {
    expect(recommendSet(spec, 0, [{ weightKg: 40, reps: 4 }])).toMatchObject({ weightKg: 40, reps: 6 });
  });
  test('a set not done last time uses the last set logged', () => {
    expect(recommendSet(spec, 2, [{ weightKg: 40, reps: 6 }])).toMatchObject({ weightKg: 40, reps: 7 });
  });
  test('bodyweight → one more rep', () => {
    expect(recommendSet({ ...spec, bodyweight: true }, 0, [{ weightKg: null, reps: 9 }])).toMatchObject({ weightKg: null, reps: 10 });
  });
  test('no history → later sets carry on from the set just done', () => {
    expect(recommendSet(spec, 2, null, [{ weightKg: 60, reps: 8 }, { weightKg: 62.5, reps: 7 }])).toMatchObject({ weightKg: 62.5, reps: 7 });
  });
  test('no history → tested 3RM start weight, or blank weight', () => {
    expect(recommendSet({ ...spec, startKg: 100 }, 0, null)).toMatchObject({ weightKg: 100, reps: 6 });
    expect(recommendSet(spec, 0, null)).toMatchObject({ weightKg: null, reps: 6 });
  });
});

describe('logging inputs', () => {
  const rec = recommendSet(spec, 0, [{ weightKg: 40, reps: 8 }]);
  test('blank boxes log the grey suggestion', () => {
    expect(entryFromInputs('', '', rec)).toEqual({ weightKg: 42.5, reps: 6 });
  });
  test('typed values win, comma decimals accepted', () => {
    expect(entryFromInputs('45,5', '5', rec)).toEqual({ weightKg: 45.5, reps: 5 });
    expect(parseNumber('abc')).toBeNull();
    expect(parseNumber('-3')).toBeNull();
  });
  test('formatting', () => {
    expect(formatSet({ weightKg: 76.25, reps: 6 })).toBe('76.25 kg × 6');
    expect(formatSet({ weightKg: null, reps: 10 })).toBe('10 reps');
  });
});

describe('history lookup', () => {
  const c = (id: string, at: string, kg: number): Completion => ({
    sessionId: id, plannedSessionId: id, completedAt: at, date: at.slice(0, 10), rpe: 7, durationMin: 50,
    stepsCompleted: 10, stepsSkipped: 0, notes: '', sets: { 'goblet-squat': [{ weightKg: kg, reps: 8 }] },
  });
  const completions = { a: c('a', '2026-01-05T10:00:00Z', 40), b: c('b', '2026-01-12T10:00:00Z', 42.5), d: { ...c('d', '2026-01-20T10:00:00Z', 0), sets: undefined } };
  test('picks the newest session that logged this exercise', () => {
    expect(previousSets(completions, 'goblet-squat')?.sets[0].weightKg).toBe(42.5);
  });
  test('excludes the session being done now', () => {
    expect(previousSets(completions, 'goblet-squat', 'b')?.sets[0].weightKg).toBe(40);
  });
  test('nothing logged → null', () => {
    expect(previousSets(completions, 'bench')).toBeNull();
  });
});

describe('workout steps carry a log box for gym sets only', () => {
  const profile: Profile = { ...baseProfile, gymAccess: 'full-gym', equipment: GYM_ACCESS_EQUIPMENT['full-gym'] };
  const programme = buildProgramme(profile, { mas: 4, maxes: { 'trap-bar': 140 } });
  const all = programme.weeks.slice(1, 3).flatMap((w) => w.sessions.map((s) => s.session));
  const steps = all.flatMap((s) => buildSteps(s));
  test('loaded gym sets have kg/reps logging', () => {
    const logged = steps.filter((s) => s.log);
    expect(logged.length).toBeGreaterThan(0);
    expect(logged.every((s) => s.kind === 'set')).toBe(true);
  });
  test('no log on warm-up, rests, runs, jumps or throws', () => {
    for (const s of steps.filter((x) => x.log)) {
      expect(s.isRest).toBeFalsy();
      expect(/jump|bound|hop|med ball (throw|slam|toss)|throw/i.test(s.title) && !/trap bar|dumbbell|barbell/i.test(s.title)).toBe(false);
    }
  });
  test('set indexes count up within an exercise', () => {
    const first = steps.find((s) => s.log)!;
    const same = steps.filter((s) => s.log?.key === first.log!.key && s.blockTitle === first.blockTitle).slice(0, 3);
    expect(same.map((s) => s.log!.setIndex).slice(0, 2)).toEqual([0, 1]);
  });
});
