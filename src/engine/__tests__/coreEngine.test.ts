import { describe, expect, test } from '@jest/globals';
import { CORE_SESSIONS } from '@/data/coreSessions';
import { aerobicSession, formatKmh, formatPace, intervalSession, masFrom1200, parseTime, runMinutes, tempoSession } from '../running';
import { buildWeek, positionBlock, sessionMinutes, targetMinutes, trimSession, type PlanInput } from '../weekPlan';

const dist = (s: { sets: { distanceM: number }[] }) => s.sets.map((x) => x.distanceM);
const reps = (s: { sets: { reps: number }[] }) => s.sets.map((x) => x.reps);
const base: PlanInput = { week: 3, sport: 'football', position: 'midfield', wants: [], sessionsPerWeek: 4, mas: 4, maxSpeed: 8.4 };

describe('running engine (checked against the player sheets)', () => {
  test('MAS from the 1200 m test', () => {
    expect(masFrom1200(300)).toBe(4);
    expect(masFrom1200(60)).toBeNull();
    expect(masFrom1200(0)).toBeNull();
  });
  test('time input parsing', () => {
    expect(parseTime('5:00')).toBe(300);
    expect(parseTime('275')).toBe(275);
    expect(parseTime('4.35')).toBeNull();
    expect(parseTime('4:75')).toBeNull();
  });
  test('speeds shown as pace or km/h, never m/s', () => {
    expect(formatPace(4)).toBe('4:10 /km');
    expect(formatKmh(8.4)).toBe('30.2 km/h');
  });
  test('interval distances and progression', () => {
    expect(dist(intervalSession(1, 4))).toEqual([88, 66, 144]);
    expect(dist(intervalSession(5, 4))).toEqual([96, 72, 144]);
    expect(dist(intervalSession(2, 4))).toEqual([90, 68, 146]);
    expect(reps(intervalSession(3, 4))).toEqual([8, 8, 7]);
    expect(dist(intervalSession(10, 4))).toEqual(dist(intervalSession(8, 4)));
  });
  test('tempo distances (70% max speed minus 7 m) and progression', () => {
    expect(dist(tempoSession(1, 9.2))).toEqual([122, 122, 186]);
    expect(dist(tempoSession(1, 8.52))).toEqual([112, 112, 172]);
    expect(reps(tempoSession(2, 8.4))).toEqual([7, 7, 6]);
  });
  test('aerobic capacity distances and progression', () => {
    expect(dist(aerobicSession(1, 4))).toEqual([576, 768, 960]);
    expect(dist(aerobicSession(5, 4))).toEqual([612, 816, 1020]);
    expect(reps(aerobicSession(3, 4))).toEqual([3, 3, 3]);
    expect(reps(aerobicSession(7, 4))).toEqual([4, 4, 4]);
  });
  test('short and reduced options drop sets', () => {
    expect(intervalSession(1, 4, { short: true }).sets).toHaveLength(2);
    expect(runMinutes(intervalSession(1, 4, { short: true }))).toBeLessThan(runMinutes(intervalSession(1, 4)));
  });
});

describe('core sessions and week planner', () => {
  test('every core session starts with a warm-up and has lettered groups', () => {
    for (const s of CORE_SESSIONS) {
      expect(s.groups[0].label).toBe('Warm-up');
      expect(s.groups.length).toBeGreaterThanOrEqual(2);
    }
  });
  test('trimming never touches speed work outside the warm-up', () => {
    for (const s of CORE_SESSIONS.filter((x) => x.category !== 'testing')) {
      const { session } = trimSession(s, 35);
      const key = (x: typeof s) =>
        x.groups.filter((g) => g.kind !== 'warmup').flatMap((g) => g.exercises.filter((e) => e.tags.some((t) => t === 'acceleration' || t === 'max-velocity')).map((e) => `${e.name}:${e.sets}`));
      expect(key(session)).toEqual(key(s));
      expect(sessionMinutes(session)).toBeLessThanOrEqual(sessionMinutes(s));
    }
    for (const s of CORE_SESSIONS) {
      const { session } = trimSession(s, 30);
      expect(session.groups[0].label).toBe('Warm-up'); // warm-ups shrink but are never dropped
    }
    expect(targetMinutes(['short-sessions'])).toBe(35);
    expect(targetMinutes([])).toBe(45);
  });
  test('the requested number of sessions', () => {
    const gym = (n: number) => buildWeek({ ...base, sessionsPerWeek: n }).filter((x) => ['speed', 'speed2', 'strength', 'upper', 'plyo'].includes(x.key));
    for (const n of [2, 3, 4, 5]) expect(gym(n)).toHaveLength(n);
    expect(gym(6)).toHaveLength(5);
  });
  test('goalkeepers get lower running volume', () => {
    const run = buildWeek({ ...base, position: 'goalkeeper' }).find((x) => x.kind === 'run');
    expect(run && run.kind === 'run' && run.run.sets.length).toBeLessThanOrEqual(2);
  });
  test('every position block is distinct', () => {
    const titles = (['goalkeeper', 'full-back-line', 'half-back-line', 'midfield', 'half-forward-line', 'full-forward-line'] as const).map((p) => positionBlock(p, 'football').title);
    expect(new Set(titles).size).toBe(6);
  });
});
