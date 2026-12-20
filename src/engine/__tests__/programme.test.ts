import { describe, expect, test } from '@jest/globals';
import type { Profile, RunPrescription, Session, Weekday } from '@/types';
import { buildProgramme, getSessionById, reducedVariant } from '../programme';
import { capacityFor, recommendPathway, weeklyStructure } from '../pathway';
import { describePlacement, scoreWeek } from '../scheduler';
import { EVIDENCE_BY_ID } from '@/data/evidence';
import { SLOT_LOAD } from '@/data/slotLabels';
import { baseProfile } from '../testFixtures';

const P = (o: Partial<Profile>): Profile => ({ ...baseProfile, ...o });
const MAS = 4; // 1200 m in 5:00
const runs = (s: Session) => s.blocks.flatMap((b) => b.items).filter((i): i is RunPrescription => i.type === 'run');
const week = (p: Profile, w: number, mas: number | null = MAS) => buildProgramme(p, { mas }).weeks[w - 1];
const partsOf = (s: Session) => s.parts ?? [s.slot];
const slots = (p: Profile, w: number, mas: number | null = MAS) => week(p, w, mas).sessions.flatMap((s) => partsOf(s.session));
/** The day's session that includes this slot (sessions sharing a day are joined). */
const bySlot = (p: Profile, w: number, slot: string, mas: number | null = MAS) => week(p, w, mas).sessions.find((s) => partsOf(s.session).includes(slot as never))?.session;

describe('pathway and capacity', () => {
  test('novices start on Club Development', () => {
    expect(recommendPathway('novice', 'high')).toBe('club');
    expect(recommendPathway('intermediate', 'high')).toBe('performance');
  });
  test('capacity comes from running base and fitness', () => {
    expect(capacityFor(P({ runningBase: 'low', fitnessLevel: 'building' }))).toBe('low');
    expect(capacityFor(P({ runningBase: 'high', fitnessLevel: 'high' }))).toBe('high');
  });
});

describe('12-week structure', () => {
  const programme = buildProgramme(baseProfile, { mas: MAS });

  test('follows the sheets: block 1 (1–4), block 2 (5–8), hold (9–11), retest (12)', () => {
    expect(programme.weeks.map((w) => w.phase.name)).toEqual([
      'Block 1', 'Block 1', 'Block 1', 'Block 1', 'Block 2', 'Block 2', 'Block 2', 'Block 2', 'Hold', 'Hold', 'Hold', 'Retest',
    ]);
    expect(programme.weeks.every((w) => w.objective.length > 10)).toBe(true);
  });

  test('week 1 and week 12 use the Testing Day; week 12 retests the 1200 m', () => {
    expect(bySlot(baseProfile, 1, 'strength')?.title).toMatch(/Testing Day/);
    expect(bySlot(baseProfile, 12, 'strength')?.title).toMatch(/Testing Day/);
    expect(bySlot(baseProfile, 6, 'strength')?.title).toMatch(/^(Full Body Strength & Power|.*Strength.*)$/);
    expect(bySlot(baseProfile, 6, 'strength')?.title).not.toMatch(/Testing/);
    expect(slots(baseProfile, 12)).toContain('mas-test');
  });

  test('without a 1200 m result, the test is scheduled and MAS-based runs wait', () => {
    expect(slots(baseProfile, 2, null)).toContain('mas-test');
    expect(slots(baseProfile, 2, null)).not.toContain('interval');
    expect(bySlot(baseProfile, 2, 'mas-test', null)?.testIds).toContain('time-trial-1200');
  });

  test('running distances come from MAS (sheet values at MAS 4.0)', () => {
    const interval = bySlot(P({ preferredSessions: 6, trainingDays: [0, 1, 2, 3, 4, 5, 6] }), 1, 'interval')!;
    expect(runs(interval).map((r) => r.target)).toEqual([
      'Cover 88 m each rep (3:47 /km)',
      'Cover 66 m each rep (3:47 /km)',
      'Cover 144 m each rep (3:28 /km)',
    ]);
  });

  test('every session has a purpose, target effort and valid evidence ids', () => {
    for (const w of programme.weeks) {
      for (const s of w.sessions) {
        expect(s.session.purpose.length).toBeGreaterThan(10);
        expect(s.session.targetRpe[0]).toBeLessThanOrEqual(s.session.targetRpe[1]);
        expect(s.session.durationMin).toBeGreaterThan(0);
        for (const id of s.session.evidence) expect(EVIDENCE_BY_ID[id]).toBeDefined();
      }
    }
  });

  test('session ids are stable per week and slot', () => {
    expect(bySlot(baseProfile, 3, 'speed')?.id).toBe('w3-speed');
  });
});

describe('weekly structure and scheduling', () => {
  test('the preferred number of gym sessions is respected, with running and hip mobility on top', () => {
    const gymSlots = ['speed', 'speed2', 'strength', 'upper', 'plyo'];
    for (const n of [2, 3, 4, 5]) {
      const all = slots(P({ preferredSessions: n, trainingDays: [0, 1, 2, 3, 4, 5, 6] }), 3);
      expect(all.filter((k) => gymSlots.includes(k))).toHaveLength(n);
      expect(all.filter((k) => k === 'hips' || k === 'hips2')).toHaveLength(2);
    }
  });

  test('sessions are never on club days', () => {
    const days = week(P({ clubTrainingDays: [2] as Weekday[], trainingDays: [0, 1, 2, 3, 4, 5, 6] }), 3).sessions.map((s) => s.weekday);
    expect(days).not.toContain(2);
  });

  test('two or more club sessions replace FORGE interval running', () => {
    const p = P({ clubTrainingDays: [1, 3] as Weekday[], trainingDays: [0, 1, 2, 3, 4, 5, 6] });
    expect(slots(p, 3)).not.toContain('interval');
    expect(weeklyStructure(p).notes.join(' ')).toMatch(/club/i);
  });

  test('no barbell gym → strength days use the pitch session, no upper-body day', () => {
    const p = P({ gymAccess: 'none', equipment: [], preferredSessions: 6, trainingDays: [0, 1, 2, 3, 4, 5, 6] });
    expect(bySlot(p, 3, 'strength')?.title).toMatch(/Pitch Prep/);
    expect(slots(p, 3)).not.toContain('upper');
  });

  test('demanding days are kept apart when there is room', () => {
    const p = P({ trainingDays: [0, 1, 2, 3, 4, 5, 6], preferredSessions: 4 });
    const w = week(p, 3);
    const high = w.sessions.filter((s) => partsOf(s.session).some((k) => SLOT_LOAD[k] === 'high')).map((s) => s.weekday).sort();
    for (let i = 1; i < high.length; i++) expect(high[i] - high[i - 1]).toBeGreaterThanOrEqual(2);
  });

  test('back-to-back demanding days score worse and are warned about', () => {
    expect(scoreWeek(['speed', 'interval', null, null, null, null, null])).toBeGreaterThan(scoreWeek(['speed', null, 'interval', null, null, null, null]));
    const forced = [
      { slot: 'speed' as const, weekday: 0 as Weekday },
      { slot: 'interval' as const, weekday: 1 as Weekday },
    ];
    expect(describePlacement(forced, forced[1]).warning).toMatch(/back-to-back/i);
  });

  test('low recent running reduces running sets in weeks 1–4 only', () => {
    const low = P({ runningBase: 'low', fitnessLevel: 'building', preferredSessions: 6, trainingDays: [0, 1, 2, 3, 4, 5, 6] });
    expect(runs(bySlot(low, 2, 'interval')!)).toHaveLength(2);
    expect(runs(bySlot(low, 6, 'interval')!)).toHaveLength(3);
  });
});

describe('core sessions in the app format', () => {
  test('sessions keep Warm-up then lettered supersets', () => {
    const s = bySlot(baseProfile, 3, 'strength')!;
    // A shared day starts with the first session's opening block (the gym warm-up, or the run).
    expect(['Warm-up', 'Aerobic Capacity', 'Extensive Tempo', 'Interval Running']).toContain(s.blocks[0].title);
    const letters = s.blocks.filter((b) => b.superset).map((b) => b.label);
    expect(letters.slice(0, 4)).toEqual(['A', 'B', 'C', 'D']);
    letters.forEach((l, i) => expect(l).toBe(String.fromCharCode(65 + i)));
  });

  test('speed days carry the position block', () => {
    const s = bySlot(baseProfile, 3, 'speed')!;
    expect(s.blocks.some((b) => b.label === 'P')).toBe(true);
    expect(s.positionNote).toBeTruthy();
  });

  test('testing day turns 3RM lifts into recordable tests', () => {
    expect(bySlot(baseProfile, 1, 'strength')?.testIds).toEqual(expect.arrayContaining(['front-squat-3rm', 'bench-3rm', 'trap-bar-3rm', 'weighted-chin-up-3rm']));
  });
});

describe('adjusted variants', () => {
  const programme = buildProgramme(baseProfile, { mas: MAS });
  const planned = programme.weeks[2].sessions[0].session;

  test('reduced variant has fewer sets and no tests', () => {
    const reduced = reducedVariant(planned);
    expect(reduced.durationMin).toBeLessThan(planned.durationMin);
    expect(reduced.blocks.some((b) => b.kind === 'test')).toBe(false);
  });

  test('variants resolve by id', () => {
    expect(getSessionById(programme, baseProfile, `${planned.id}--reduced`)?.title).toMatch(/^Reduced/);
    expect(getSessionById(programme, baseProfile, `${planned.id}--recovery`)?.category).toBe('recovery');
    expect(getSessionById(programme, baseProfile, 'w3-recovery-alt')?.category).toBe('recovery');
    expect(getSessionById(programme, baseProfile, 'nonsense')).toBeNull();
  });
});
