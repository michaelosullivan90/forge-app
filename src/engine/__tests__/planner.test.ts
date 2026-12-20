import { describe, expect, test } from '@jest/globals';
import { CORE_SESSIONS } from '@/data/coreSessions';
import type { CustomSession, Profile } from '@/types';
import { customToSession, validateCustom } from '../custom';
import { GYM_ACCESS_EQUIPMENT } from '../pathway';
import { buildProgramme, editedSessionId, getSessionById } from '../programme';
import { buildSteps } from '../workout';
import { positionBlock } from '../weekPlan';
import { baseProfile } from '../testFixtures';

const profile: Profile = { ...baseProfile, gymAccess: 'full-gym', equipment: GYM_ACCESS_EQUIPMENT['full-gym'] };
const elite: Profile = { ...profile, level: 'inter-county' };
const MAS = 4.2;

const sheetNames = new Set([
  ...CORE_SESSIONS.flatMap((s) => s.groups.flatMap((g) => g.exercises.map((e) => e.name))),
  ...positionBlock(profile.position, profile.sport).exercises.map((e) => e.name),
]);
const exerciseNames = (p: ReturnType<typeof buildProgramme>) =>
  p.weeks.flatMap((w) => w.sessions.flatMap((s) => s.session.blocks.flatMap((b) => b.items.filter((i) => i.type === 'exercise').map((i) => i.name))));

describe('only your own sessions', () => {
  test.each([['standard', profile], ['inter-county', elite]])('%s: every exercise in all 12 weeks comes from your sheets', (_n, p) => {
    const extra = exerciseNames(buildProgramme(p as Profile, { mas: MAS })).filter((n) => !sheetNames.has(n) && !/^Warm-up flow/.test(n));
    // Recovery-session mobility drills are also from the sheets; anything else would be an added exercise.
    expect([...new Set(extra)]).toEqual([]);
  });
});

describe('inter-county week (high-low)', () => {
  const prog = buildProgramme(elite, { mas: MAS });
  const wk = (n: number) => prog.weeks[n - 1].sessions;
  test('Mon–Sat layout: Mon/Wed/Fri high, hip mobility Tue + Thu, Sat aerobic, Sun off', () => {
    const w = wk(3);
    expect(w.map((s) => s.weekday)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(w.find((s) => s.weekday === 0)!.session.intensity).toBe('high');
    expect(w.find((s) => s.weekday === 2)!.session.intensity).toBe('high');
    expect(w.find((s) => s.weekday === 4)!.session.intensity).toBe('high');
    expect(w.find((s) => s.weekday === 1)!.session.title).toBe('Hip Mobility');
    expect(w.find((s) => s.weekday === 3)!.session.title).toBe('Hip Mobility');
    expect(w.find((s) => s.weekday === 5)!.session.title).toBe('Aerobic Capacity');
  });
  test('running count: 1 → Wed intervals only; 3 → + Tue tempo, with the load tailored', () => {
    const one = buildProgramme({ ...elite, runningSessions: 1 }, { mas: MAS }).weeks[2].sessions;
    expect(one.map((s) => s.weekday)).toEqual([0, 1, 2, 3, 4]);
    const three = buildProgramme({ ...elite, runningSessions: 3 }, { mas: MAS }).weeks[2].sessions;
    expect(three.find((s) => s.weekday === 1)!.session.title).toBe('Tempo + Hip Mobility');
    expect(three.find((s) => s.weekday === 4)!.session.title).toMatch(/Power Primer/);
    const aerobicSets = (ss: typeof three) => ss.find((s) => s.weekday === 5)!.session.blocks.flatMap((b) => b.items).filter((i) => i.type === 'run').length;
    expect(aerobicSets(three)).toBe(2);
    expect(aerobicSets(wk(3))).toBe(3);
  });
  test('the bike is not in the plan (it lives in the session bank)', () => {
    expect(prog.weeks.flatMap((w) => w.sessions).some((s) => s.session.slot === 'bike')).toBe(false);
  });
  test('no two high days back to back in any week', () => {
    for (const w of prog.weeks) {
      const high = w.sessions.filter((s) => s.session.intensity === 'high').map((s) => s.weekday);
      for (const d of high) expect(high).not.toContain(d + 1);
    }
  });
  test('speed comes before the gym on shared days', () => {
    const mon = wk(3).find((s) => s.weekday === 0)!.session;
    const kinds = mon.blocks.map((b) => b.kind);
    expect(kinds.indexOf('speed')).toBeLessThan(kinds.indexOf('strength'));
  });
  test('varied week to week using your own sessions', () => {
    expect(wk(2)[0].session.title).not.toBe(wk(3)[0].session.title);
    expect(wk(2).find((s) => s.weekday === 4)!.session.title).toMatch(/Power Primer/);
    expect(wk(3).find((s) => s.weekday === 4)!.session.title).toMatch(/Plyometrics/);
  });
  test('combined sessions keep superset letters running on (no two "Superset A")', () => {
    const mon = wk(3).find((s) => s.weekday === 0)!.session;
    const labels = mon.blocks.map((b) => b.label).filter((l): l is string => !!l && /^[A-Z]$/.test(l));
    expect(new Set(labels).size).toBe(labels.length);
    expect(new Set(buildSteps(mon).map((s) => s.itemKey)).size).toBeGreaterThan(5);
  });
  test('testing weeks: Friday is Testing Day, Wednesday the 1200 m test when untested', () => {
    const w1 = buildProgramme(elite, { mas: null }).weeks[0].sessions;
    expect(w1.find((s) => s.weekday === 4)!.session.title).toMatch(/Testing Day/);
    expect(w1.find((s) => s.weekday === 2)!.session.title).toMatch(/1200 m Test/);
  });
});

describe('weekly planner edits', () => {
  const base = buildProgramme(profile, { mas: MAS });
  const week3 = base.weeks[2].sessions;
  const [first, second] = week3;

  test('swap two days keeps both session ids (completions stay linked)', () => {
    const p = buildProgramme(profile, {
      mas: MAS,
      planEdits: { '3': { [first.weekday]: { kind: 'slot', slot: second.session.slot }, [second.weekday]: { kind: 'slot', slot: first.session.slot } } },
    });
    const w = p.weeks[2].sessions;
    expect(w.find((s) => s.weekday === first.weekday)!.session.id).toBe(second.session.id);
    expect(w.find((s) => s.weekday === second.weekday)!.session.id).toBe(first.session.id);
    expect(w.every((s) => s.edited)).toBe(false); // untouched days aren't marked
  });
  test('move a session to a rest day frees its old day', () => {
    const restDay = [0, 1, 2, 3, 4, 5, 6].find((d) => !week3.some((s) => s.weekday === d))!;
    const p = buildProgramme(profile, { mas: MAS, planEdits: { '3': { [restDay]: { kind: 'slot', slot: first.session.slot } } } });
    const w = p.weeks[2].sessions;
    expect(w.find((s) => s.weekday === first.weekday)).toBeUndefined();
    expect(w.find((s) => s.weekday === restDay)!.session.id).toBe(first.session.id);
    expect(w).toHaveLength(week3.length);
  });
  test('replace with a library session, a run, the bike, or rest', () => {
    const p = buildProgramme(profile, {
      mas: MAS,
      planEdits: { '3': { [first.weekday]: { kind: 'core', id: 'plyometric-day' }, [second.weekday]: { kind: 'rest' } } },
    });
    const w = p.weeks[2].sessions;
    const swapped = w.find((s) => s.weekday === first.weekday)!;
    expect(swapped.session.title).toBe('Plyometric Day');
    expect(swapped.session.id).toBe(editedSessionId(3, first.weekday, { kind: 'core', id: 'plyometric-day' }));
    expect(getSessionById(p, profile, swapped.session.id)?.title).toBe('Plyometric Day');
    expect(w.find((s) => s.weekday === second.weekday)).toBeUndefined();
    const bike = buildProgramme(profile, { mas: MAS, planEdits: { '3': { 6: { kind: 'run', type: 'bike' } } } }).weeks[2].sessions.find((s) => s.weekday === 6)!;
    expect(bike.session.title).toMatch(/Bike/);
  });
  test('edits only affect their own week', () => {
    const p = buildProgramme(profile, { mas: MAS, planEdits: { '3': { [first.weekday]: { kind: 'rest' } } } });
    expect(p.weeks[3].sessions.map((s) => s.session.id)).toEqual(base.weeks[3].sessions.map((s) => s.session.id));
  });
  test('warns when you stack two demanding days', () => {
    const p = buildProgramme(profile, { mas: MAS, planEdits: { '3': { 0: { kind: 'core', id: 'accel-cod' }, 1: { kind: 'run', type: 'interval' } } } });
    const tue = p.weeks[2].sessions.find((s) => s.weekday === 1)!;
    expect(tue.scheduleWarning).toMatch(/demanding/);
  });
});

describe('your own sessions', () => {
  const ctx = { week: 3, phaseName: 'Block 1', theme: '', positionTitle: '', positionWhy: '' };
  const gym: CustomSession = { id: 'custom-1', name: 'Arms', type: 'gym', createdAt: '', runs: [], exercises: [
    { name: 'Dumbbell bicep curl', sets: 3, reps: '8–12', restSec: 60 },
    { name: 'Plank', sets: 2, reps: '30 s', restSec: 30 },
  ] };
  const run: CustomSession = { id: 'custom-2', name: 'Shuttles', type: 'run', createdAt: '', exercises: [], runs: [
    { sets: 2, reps: 6, distanceM: 150, recoverySec: 45, setRecoverySec: 180, percentMas: 110 },
  ] };
  test('gym: loaded sets get kg × reps logging, timed holds do not', () => {
    const s = customToSession(gym, ctx, null, 'w3-d1-custom-1');
    const items = s.blocks.flatMap((b) => b.items);
    expect(items[0].type === 'exercise' && items[0].log?.repRange).toEqual([8, 12]);
    expect(items[1].type === 'exercise' && items[1].log).toBeUndefined();
    expect(buildSteps(s).some((st) => st.log)).toBe(true);
  });
  test('running: % MAS becomes a personal target', () => {
    const s = customToSession(run, ctx, MAS, 'x');
    const item = s.blocks[0].items[0];
    expect(item.type === 'run' && item.target).toMatch(/each 150 m in 0:32/);
    expect(item.type === 'run' && item.sets).toBe(2);
  });
  test('in the planner, a custom session shows up on its day', () => {
    const p = buildProgramme(profile, { mas: MAS, customSessions: [gym], planEdits: { '2': { 3: { kind: 'custom', id: 'custom-1' } } } });
    expect(p.weeks[1].sessions.find((s) => s.weekday === 3)!.session.title).toBe('Arms');
  });
  test('validation', () => {
    expect(validateCustom({ ...gym, name: ' ' })).toContain('Give the session a name.');
    expect(validateCustom({ ...run, runs: [{ sets: 1, reps: 0, recoverySec: 0, setRecoverySec: 0 }] }).length).toBeGreaterThan(0);
    expect(validateCustom(gym)).toEqual([]);
  });
});

describe('gym-first week with 1–3 runs', () => {
  const all7 = { ...profile, trainingDays: [0, 1, 2, 3, 4, 5, 6] as Profile['trainingDays'] };
  const parts = (s: { session: { parts?: string[]; slot: string } }) => s.session.parts ?? [s.session.slot];
  const runSlots = ['interval', 'aerobic', 'tempo', 'mas-test'];
  const weekOf = (p: Profile, w = 3, mas: number | null = MAS) => buildProgramme(p, { mas }).weeks[w - 1].sessions;

  test.each([
    [1, ['interval']],
    [2, ['interval', 'aerobic']],
    [3, ['interval', 'aerobic', 'tempo']],
  ] as const)('%i run(s) a week → %j', (n, expected) => {
    for (const p of [profile, all7, elite]) {
      const runs = weekOf({ ...p, runningSessions: n }).flatMap(parts).filter((k) => runSlots.includes(k));
      expect([...runs].sort()).toEqual([...expected].sort());
    }
  });

  test('running is never on two days in a row, and there is always a rest day', () => {
    for (const p of [profile, all7, { ...all7, preferredSessions: 5 }, { ...profile, clubTrainingDays: [2] as Profile['clubTrainingDays'] }]) {
      for (const n of [1, 2, 3] as const) {
        for (const w of [2, 3, 6]) {
          const sessions = weekOf({ ...p, runningSessions: n }, w);
          const runDays = sessions.filter((s) => parts(s).some((k) => runSlots.includes(k))).map((s) => s.weekday);
          for (const d of runDays) expect(runDays).not.toContain((d + 1) % 7);
          expect(sessions.length).toBeLessThan(7);
        }
      }
    }
  });

  test('hip mobility is every Tuesday and Thursday', () => {
    for (const p of [profile, all7, elite, { ...profile, trainingDays: [0, 2, 4, 5] as Profile['trainingDays'] }]) {
      for (const w of [1, 3, 12]) {
        const sessions = weekOf(p, w);
        expect(parts(sessions.find((s) => s.weekday === 1)!)).toContain('hips');
        expect(parts(sessions.find((s) => s.weekday === 3)!)).toContain('hips2');
      }
    }
  });

  test('three runs: load accounted for (aerobic 2 sets, lighter power day, trimmed strength), intervals full', () => {
    const p2 = { ...all7, preferredSessions: 5, runningSessions: 2 as const };
    const p3 = { ...p2, runningSessions: 3 as const };
    const find = (ss: ReturnType<typeof weekOf>, slot: string) => ss.find((s) => parts(s).includes(slot))!.session;
    const runCount = (s: ReturnType<typeof find>, title: string) => s.blocks.filter((b) => b.title === title).flatMap((b) => b.items).filter((i) => i.type === 'run').length;
    const w2 = weekOf(p2, 3);
    const w3 = weekOf(p3, 3);
    expect(runCount(find(w2, 'aerobic'), 'Aerobic Capacity')).toBe(3);
    expect(runCount(find(w3, 'aerobic'), 'Aerobic Capacity')).toBe(2);
    expect(runCount(find(w3, 'interval'), 'Interval Running')).toBe(3);
    expect(find(weekOf(p2, 3), 'plyo').title).toMatch(/Plyometric|Plyometrics/);
    expect(find(w3, 'plyo').title).toMatch(/Primer/);
    // Strength may share a day with hip mobility now, so count only the strength part's exercises.
    const exercises = (s: ReturnType<typeof find>) => s.blocks.filter((b) => !/hip/i.test(b.title)).flatMap((b) => b.items).filter((i) => i.type === 'exercise').length;
    const strengthOnly = (p: Profile) => find(weekOf(p, 6), 'strength');
    expect(exercises(strengthOnly({ ...p3 }))).toBeLessThanOrEqual(exercises(strengthOnly({ ...p2 })));
    expect(buildProgramme(p3, { mas: MAS }).structureNotes.join(' ')).toMatch(/Three runs/);
  });

  test('the 1200 m test gets fresh legs: first on its day, never with heavy legs or plyometrics', () => {
    for (const p of [profile, all7, { ...all7, preferredSessions: 5 }]) {
      for (const n of [1, 2, 3] as const) {
        const day = weekOf({ ...p, runningSessions: n }, 2, null).find((s) => parts(s).includes('mas-test'))!;
        expect(parts(day)[0]).toBe('mas-test');
        expect(parts(day).filter((k) => ['strength', 'plyo'].includes(k))).toEqual([]);
      }
    }
  });

  test('two club nights: no interval session, running stays aerobic', () => {
    const p = { ...all7, clubTrainingDays: [1, 3] as Profile['clubTrainingDays'], runningSessions: 2 as const };
    const keys = weekOf(p).flatMap(parts);
    expect(keys).not.toContain('interval');
    expect(keys).toEqual(expect.arrayContaining(['aerobic', 'tempo']));
  });

  test('your own sessions live in the bank — never in the plan unless you swap one in', () => {
    const cs: CustomSession = { id: 'cs-bank', name: 'My arms', type: 'gym', exercises: [{ name: 'Barbell curl', sets: 3, reps: '10', restSec: 60 }], runs: [], createdAt: '2026-01-01' };
    const plain = buildProgramme(profile, { mas: MAS, customSessions: [cs] });
    expect(plain.weeks.flatMap((w) => w.sessions).some((s) => s.session.id.includes('cs-bank'))).toBe(false);
    const mon = plain.weeks[2].sessions.find((s) => s.weekday === 0)!;
    const swapped = buildProgramme(profile, { mas: MAS, customSessions: [cs], planEdits: { '3': { 0: { kind: 'custom', id: 'cs-bank' } } } });
    expect(swapped.weeks[2].sessions.find((s) => s.weekday === 0)!.session.title).toBe('My arms');
    expect(swapped.weeks[2].sessions.some((s) => s.session.id === mon.session.id)).toBe(false);
    expect(swapped.weeks[3].sessions.some((s) => s.session.id.includes('cs-bank'))).toBe(false);
  });
});

describe('hip mobility is an add-on, not a gym session', () => {
  test('gym count excludes hip mobility, and gym can share Tue/Thu', () => {
    const p: Profile = { ...baseProfile, trainingDays: [0, 1, 2, 3, 4, 5, 6], preferredSessions: 4, runningSessions: 2, pathway: 'performance' };
    const week = buildProgramme(p, { mas: MAS }).weeks[2].sessions;
    const slots = week.flatMap((s) => s.session.parts ?? [s.session.slot]);
    const gym = slots.filter((s) => ['speed', 'speed2', 'strength', 'upper', 'plyo'].includes(s));
    expect(gym.length).toBe(4);
    expect(slots.filter((s) => s === 'hips' || s === 'hips2').length).toBe(2);
    const hipDays = week.filter((s) => (s.session.parts ?? [s.session.slot]).some((x) => x === 'hips' || x === 'hips2'));
    expect(hipDays.map((s) => s.weekday).sort()).toEqual([1, 3]);
    // With 4 gym sessions, at least one goes on a hip mobility day rather than costing a rest day.
    expect(hipDays.some((s) => (s.session.parts ?? []).some((x) => gym.includes(x)))).toBe(true);
  });
});
