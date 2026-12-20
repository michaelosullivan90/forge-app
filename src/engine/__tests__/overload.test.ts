import { describe, expect, test } from '@jest/globals';
import { CORE_BY_ID, CORE_SESSIONS } from '@/data/coreSessions';
import { TESTS } from '@/data/tests';
import type { Exercise, ExerciseGroup } from '@/types/core';
import { e1rmFrom3RM, overloadSuggestion, pctFor, repRange, repTarget, testedLoad } from '../overload';
import { buildProgramme } from '../programme';
import { latestLiftMaxes } from '../targets';
import { baseProfile } from '../testFixtures';

const find = (sessionId: string, name: string): [Exercise, ExerciseGroup['kind']] => {
  for (const g of CORE_BY_ID[sessionId].groups) for (const e of g.exercises) if (e.name === name) return [e, g.kind];
  throw new Error(name);
};

describe('formulas', () => {
  test('estimated 1RM from a 3RM and %1RM for reps in reserve', () => {
    expect(e1rmFrom3RM(100)).toBeCloseTo(110);
    expect(pctFor(6, 3)).toBeCloseTo(1 / 1.3);
  });
  test('rep ranges and weekly rep targets (double progression)', () => {
    expect(repRange('8–12, heavy')).toEqual([8, 12]);
    expect(repRange('5 each side')).toEqual([5, 5]);
    expect(repRange('Max reps')).toBeNull();
    expect([1, 2, 3, 4].map((w) => repTarget([8, 12], w))).toEqual([8, 9, 11, 12]);
    expect(repTarget([8, 12], 5)).toBe(8); // new block restarts at the bottom
    expect(repTarget([8, 12], 10)).toBe(12); // weeks 9–11 at the top
  });
});

describe('tested lifts get kg figures that rise week to week', () => {
  test('trap bar wave from a 140 kg 3RM', () => {
    const loads = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((w) => testedLoad('trap-bar', 140, 6, w));
    expect(loads).toEqual([117.5, 120, 122.5, 125, 120, 122.5, 125, 127.5, 122.5, 125, 127.5]);
    expect(loads[7]).toBeGreaterThan(loads[3]); // each block peaks higher
  });
  test('bench goes up in smaller steps', () => {
    expect(testedLoad('bench', 90, 6, 2) - testedLoad('bench', 90, 6, 1)).toBe(1.25);
  });
  test('suggestion text uses the tested load and states the change', () => {
    const [e, k] = find('full-body-1', 'Trap bar deadlift');
    expect(overloadSuggestion(e, k, 3, { 'trap-bar': 140 })).toMatch(/^Week 3: 3 × 6 @ 122\.5 kg \(\+2\.5 kg on last week\)/);
    expect(overloadSuggestion(e, k, 3, {})).toMatch(/Do the Testing Day/);
  });
  test('elevated trap bar deadlift uses 85% as on the sheet', () => {
    const [e, k] = find('game-day-primer', 'Elevated trap bar deadlift');
    expect(overloadSuggestion(e, k, 3, { 'trap-bar': 140 })).toMatch(/@ 130 kg \(85%/);
  });
});

describe('every other exercise gets a sensible rule', () => {
  test('dumbbell work: reps climb, then the next dumbbell', () => {
    const [e, k] = find('upper-body-pump', 'Dumbbell seated shoulder press');
    expect(overloadSuggestion(e, k, 1)).toMatch(/pick a starting weight/);
    expect(overloadSuggestion(e, k, 2)).toMatch(/3 × 9 .*one more rep/);
    expect(overloadSuggestion(e, k, 4)).toMatch(/3 × 12 — top of the range.*next dumbbell/);
  });
  test('bodyweight work progresses by reps or difficulty, never kg', () => {
    for (const [sid, name] of [['full-body-1', 'Close-grip push-up'], ['lower-strength-prep', 'Kneeling hinge'], ['gd1-primer', 'Copenhagen straight leg']] as const) {
      const [e, k] = find(sid, name);
      expect(overloadSuggestion(e, k, 3)).not.toMatch(/kg/);
    }
  });
  test('power work: speed first', () => {
    const [e, k] = find('upper-body-pump', 'Medicine ball oblique throw');
    expect(overloadSuggestion(e, k, 3)).toMatch(/next ball up only if every throw stays fast/);
  });
  test('no figures for warm-ups, isometrics, sprint and footwork drills', () => {
    for (const s of CORE_SESSIONS) {
      for (const g of s.groups) {
        for (const e of g.exercises) {
          const x = overloadSuggestion(e, g.kind, 3);
          if (g.kind === 'warmup' || e.tags.some((t) => ['isometric', 'acceleration', 'max-velocity', 'change-of-direction', 'mobility'].includes(t))) {
            expect(x).toBeUndefined();
          }
        }
      }
    }
  });
});

describe('in the app', () => {
  test('tested 3RMs flow from test results into gym sessions', () => {
    const maxes = latestLiftMaxes([
      { id: 'a', testId: 'trap-bar-3rm', date: '2026-01-05', value: 140, notes: '', createdAt: '2026-01-05T10:00:00Z' },
    ]);
    expect(maxes).toEqual({ 'trap-bar': 140 });
    const w3 = buildProgramme(baseProfile, { mas: 4, maxes }).weeks[2].sessions.find((s) => (s.session.parts ?? [s.session.slot]).includes('strength'))!.session;
    const tbd = w3.blocks.flatMap((b) => b.items).find((i) => i.type === 'exercise' && i.name === 'Trap bar deadlift');
    expect(tbd && tbd.type === 'exercise' && tbd.suggestion).toMatch(/122\.5 kg/);
  });
  test('the aerobic test is the 1200 m time trial only — no Bronco or 2 km test', () => {
    const ids = TESTS.map((t) => t.id);
    expect(ids).toContain('time-trial-1200');
    expect(ids).not.toContain('bronco');
    expect(ids).not.toContain('time-trial-2km');
  });
});
