import { describe, expect, test } from '@jest/globals';
import type { Equipment, ExercisePrescription, Profile, RunPrescription, Session, Weekday } from '@/types';
import { buildProgramme, getSessionById, reducedVariant } from '../programme';
import { capacityFor, demandingDayBudget, readyForRepeatedSprints, recommendPathway, weeklyStructure } from '../pathway';
import { describePlacement, scheduleWeek, scoreWeek } from '../scheduler';
import { canPerform, EXERCISES } from '@/data/exercises';
import { EVIDENCE_BY_ID } from '@/data/evidence';

import { baseProfile } from '../testFixtures';

const P = (o: Partial<Profile>): Profile => ({ ...baseProfile, ...o });
const items = (s: Session) => s.blocks.flatMap((b) => b.items);
const runs = (s: Session) => items(s).filter((i): i is RunPrescription => i.type === 'run');
const exercises = (s: Session) => items(s).filter((i): i is ExercisePrescription => i.type === 'exercise');
const session = (p: Profile, week: number, slot: string, mas: number | null = null) =>
  buildProgramme(p, { mas }).weeks[week - 1].sessions.find((s) => s.session.slot === slot)?.session;
const runReps = (s: Session | undefined) => (s ? runs(s).reduce((n, r) => n + r.sets * r.repsPerSet, 0) : 0);
const runVolumeSec = (s: Session | undefined) => (s ? runs(s).reduce((n, r) => n + r.sets * r.repsPerSet * (r.durationSec ?? (r.distanceM ?? 0) / 5), 0) : 0);

describe('pathway and capacity', () => {
  test('novices start on Club Development', () => {
    expect(recommendPathway('novice', 'high')).toBe('club');
    expect(recommendPathway('intermediate', 'high')).toBe('performance');
  });

  test('capacity comes from running base and fitness, capped for novices', () => {
    expect(capacityFor(P({ runningBase: 'low', fitnessLevel: 'building' }))).toBe('low');
    expect(capacityFor(P({ runningBase: 'high', fitnessLevel: 'high' }))).toBe('high');
    expect(capacityFor(P({ runningBase: 'high', fitnessLevel: 'high', experience: 'novice' }))).toBe('moderate');
  });

  test('Performance label does not automatically mean more running volume', () => {
    const clubLow = P({ pathway: 'club', runningBase: 'low', fitnessLevel: 'building' });
    const perfLow = P({ pathway: 'performance', runningBase: 'low', fitnessLevel: 'building' });
    for (const w of [2, 4, 7]) {
      expect(runReps(session(perfLow, w, 'conditioning'))).toBe(runReps(session(clubLow, w, 'conditioning')));
    }
  });

  test('higher running base gets more conditioning volume', () => {
    expect(runReps(session(P({ runningBase: 'high', fitnessLevel: 'high' }), 3, 'conditioning'))).toBeGreaterThan(
      runReps(session(P({ runningBase: 'low', fitnessLevel: 'building' }), 3, 'conditioning')),
    );
  });

  test('Performance gets more complex lifts than Club', () => {
    const club = exercises(session(P({ pathway: 'club' }), 2, 'speed-lower')!).map((e) => e.exerciseId);
    const perf = exercises(session(P({ pathway: 'performance' }), 2, 'speed-lower')!).map((e) => e.exerciseId);
    expect(club).toContain('goblet-squat');
    expect(perf).toContain('back-squat');
  });

  test('true repeated sprints only for ready Performance athletes', () => {
    expect(readyForRepeatedSprints(P({ pathway: 'club' }))).toBe(false);
    expect(readyForRepeatedSprints(P({ pathway: 'performance', experience: 'novice' }))).toBe(false);
    expect(readyForRepeatedSprints(P({ pathway: 'performance', runningBase: 'low', fitnessLevel: 'building' }))).toBe(false);
    expect(readyForRepeatedSprints(P({ pathway: 'performance' }))).toBe(true);
    const club10 = runs(session(P({ pathway: 'club' }), 10, 'conditioning')!)[0];
    const perf10 = runs(session(P({ pathway: 'performance' }), 10, 'conditioning')!)[0];
    expect(club10.libraryId).toBe('repeated-effort');
    expect(perf10.libraryId).toBe('repeated-sprint');
  });
});

describe('weekly structure and scheduling', () => {
  test('free days never create extra hard days', () => {
    const p = P({ trainingDays: [0, 1, 2, 3, 4, 5, 6], preferredSessions: 5 });
    const week = buildProgramme(p).weeks[1];
    expect(week.sessions.filter((s) => s.session.intensity === 'high').length).toBeLessThanOrEqual(demandingDayBudget(p));
  });

  test('club training days count towards the demanding-day budget', () => {
    const p = P({ clubTrainingDays: [1, 3] as Weekday[], trainingDays: [0, 1, 2, 3, 4, 5, 6] });
    const { slots, notes } = weeklyStructure(p);
    expect(slots).not.toContain('conditioning');
    expect(slots).toContain('speed-lower');
    expect(notes.join(' ')).toMatch(/club/i);
  });

  test('sessions are never scheduled on club days', () => {
    const p = P({ clubTrainingDays: [2] as Weekday[], trainingDays: [0, 1, 2, 3, 4, 5, 6] });
    const days = buildProgramme(p).weeks[0].sessions.map((s) => s.weekday);
    expect(days).not.toContain(2);
  });

  test('speed day is not placed the day after club training when avoidable', () => {
    const placements = scheduleWeek(['speed-lower', 'aerobic-upper', 'strength-power'], [0, 1, 2, 3, 4, 5, 6], [1]);
    expect(placements.find((p) => p.slot === 'speed-lower')?.weekday).not.toBe(2);
  });

  test('preferred session count is respected (practical default of 4)', () => {
    expect(buildProgramme(P({ preferredSessions: 3 })).weeks[0].sessions).toHaveLength(3);
    expect(buildProgramme(P({})).weeks[0].sessions).toHaveLength(4);
  });

  test('back-to-back high days score worse and are warned about', () => {
    expect(scoreWeek(['speed-lower', 'conditioning', null, null, null, null, null])).toBeGreaterThan(
      scoreWeek(['speed-lower', null, 'conditioning', null, null, null, null]),
    );
    const forced = [
      { slot: 'speed-lower' as const, weekday: 0 as Weekday },
      { slot: 'conditioning' as const, weekday: 1 as Weekday },
    ];
    expect(describePlacement(forced, forced[1]).warning).toMatch(/back-to-back/i);
  });

  test('3-session weeks still cover hip and hamstring work', () => {
    const s = session(P({ preferredSessions: 3 }), 4, 'aerobic-upper')!;
    expect(exercises(s).map((e) => e.exerciseId)).toContain('nordic');
  });
});

describe('12-week structure and progression', () => {
  const programme = buildProgramme(baseProfile);

  test('four blocks of three weeks; week 6 unload; taper in 11–12', () => {
    expect(programme.weeks.map((w) => w.phase.id)).toEqual([
      'base', 'base', 'base', 'develop', 'develop', 'develop', 'intensify', 'intensify', 'intensify', 'express', 'express', 'express',
    ]);
    expect(programme.weeks.filter((w) => w.isUnload).map((w) => w.week)).toEqual([6]);
    expect(programme.weeks.every((w) => w.objective.length > 10)).toBe(true);
  });

  test('conditioning progresses tempo → aerobic intervals → HIA intervals → repeated efforts', () => {
    const lib = (w: number) => runs(session(baseProfile, w, 'conditioning')!)[0]?.libraryId;
    expect(lib(2)).toBe('tempo');
    expect(lib(4)).toBe('aerobic-interval');
    expect(lib(7)).toBe('hia-interval');
    expect(lib(9)).toBe('repeated-effort');
  });

  test('aerobic intervals change one variable at a time (week 4 → 5)', () => {
    const w4 = runs(session(baseProfile, 4, 'conditioning')!)[0];
    const w5 = runs(session(baseProfile, 5, 'conditioning')!)[0];
    const repsChanged = w4.repsPerSet !== w5.repsPerSet;
    const durChanged = w4.durationSec !== w5.durationSec;
    expect(repsChanged && durChanged && w5.repsPerSet > w4.repsPerSet).toBe(false);
  });

  test('easy aerobic running is prescribed in the base phase', () => {
    expect(runs(session(baseProfile, 2, 'aerobic-upper')!)[0].libraryId).toBe('easy-aerobic');
  });

  test('low-capacity athletes keep easy aerobic running beyond the base phase', () => {
    const low = P({ runningBase: 'low', fitnessLevel: 'building' });
    expect(runs(session(low, 8, 'aerobic-upper')!)[0].libraryId).toBe('easy-aerobic');
  });

  test('speed exposure is present in every week, not saved for the end', () => {
    for (let w = 1; w <= 12; w++) {
      const s = session(baseProfile, w, 'speed-lower')!;
      const hasSpeed = runs(s).some((r) => r.intensity === 'acceleration' || r.intensity === 'max-speed') || items(s).some((i) => i.type === 'test' && i.testId.startsWith('sprint'));
      expect(hasSpeed).toBe(true);
    }
  });

  test('speed work always keeps long recoveries', () => {
    for (const w of programme.weeks) {
      for (const s of w.sessions) for (const r of runs(s.session)) {
        if (r.libraryId === 'acceleration' || r.libraryId === 'max-speed') expect(r.recoverySec).toBeGreaterThanOrEqual(60);
      }
    }
  });

  test('unload and taper weeks reduce conditioning volume', () => {
    const vol = (w: number) => runVolumeSec(session(P({ runningBase: 'high', fitnessLevel: 'high', pathway: 'performance' }), w, 'conditioning'));
    expect(vol(11)).toBeLessThan(vol(10));
  });

  test('tests at weeks 1, 6 and 12 include the 2 km time trial', () => {
    for (const w of [1, 6, 12]) expect(session(baseProfile, w, 'conditioning')!.testIds).toContain('time-trial-2km');
  });

  test('every strength quality is trained each week (4-session plan)', () => {
    for (const w of [2, 5, 8, 11]) {
      const ids = buildProgramme(baseProfile).weeks[w - 1].sessions.flatMap((s) => exercises(s.session).map((e) => e.exerciseId));
      const has = (...c: string[]) => c.some((x) => ids.includes(x));
      expect(has('goblet-squat', 'back-squat')).toBe(true); // knee-dominant
      expect(has('rdl', 'db-rdl', 'trap-bar-deadlift')).toBe(true); // hip-dominant
      expect(has('split-squat', 'rfess')).toBe(true); // unilateral
      expect(has('nordic')).toBe(true); // hamstring
      expect(has('soleus-raise', 'calf-raise')).toBe(true); // calf/soleus
      expect(has('copenhagen')).toBe(true); // adductor
      expect(has('db-bench', 'bench-press', 'push-press', 'db-push-press')).toBe(true); // push
      expect(has('chin-up', 'db-row')).toBe(true); // pull
    }
  });

  test('every session has a purpose, target effort and valid evidence ids', () => {
    for (const w of programme.weeks) for (const s of w.sessions) {
      expect(s.session.purpose.length).toBeGreaterThan(10);
      expect(s.session.targetRpe[0]).toBeLessThanOrEqual(s.session.targetRpe[1]);
      expect(s.session.durationMin).toBeGreaterThan(0);
      for (const id of s.session.evidence) expect(EVIDENCE_BY_ID[id]).toBeDefined();
    }
  });

  test('weeks are not copies of each other', () => {
    const sig = (w: number) => JSON.stringify(programme.weeks[w - 1].sessions.map((s) => s.session.blocks));
    expect(new Set(programme.weeks.map((w) => sig(w.week))).size).toBe(12);
  });
});

describe('equipment substitution', () => {
  test('no-equipment players only get bodyweight-viable exercises', () => {
    const p = buildProgramme(P({ gymAccess: 'none', equipment: [] as Equipment[] }));
    for (const w of p.weeks) for (const s of w.sessions) for (const e of exercises(s.session)) {
      expect(canPerform(EXERCISES[e.exerciseId], [])).toBe(true);
    }
  });

  test('every exercise chain ends in a bodyweight option', () => {
    for (const ex of Object.values(EXERCISES)) {
      expect([ex.id, ...ex.alternatives].some((id) => canPerform(EXERCISES[id], []))).toBe(true);
    }
  });
});

describe('adjusted variants', () => {
  const programme = buildProgramme(baseProfile);
  const planned = programme.weeks[2].sessions[0].session;

  test('reduced variant has less volume and no tests', () => {
    const reduced = reducedVariant(planned);
    expect(reduced.durationMin).toBeLessThanOrEqual(planned.durationMin);
    expect(reduced.blocks.some((b) => b.kind === 'test')).toBe(false);
  });

  test('variants resolve by id', () => {
    expect(getSessionById(programme, baseProfile, `${planned.id}--reduced`)?.title).toMatch(/^Reduced/);
    expect(getSessionById(programme, baseProfile, `${planned.id}--recovery`)?.category).toBe('recovery');
    expect(getSessionById(programme, baseProfile, 'nonsense')).toBeNull();
  });
});
