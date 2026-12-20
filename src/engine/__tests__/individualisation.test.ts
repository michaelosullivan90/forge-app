import { describe, expect, test } from '@jest/globals';
import type { CheckIn, Completion, Position, Profile, TestResult } from '@/types';
import { buildProgramme } from '../programme';
import { latestMas } from '../targets';
import { progressionAdvice } from '../adaptation';
import { evaluateCheckIn } from '../wellness';
import { positionBlock } from '../weekPlan';
import { baseProfile } from '../testFixtures';

const P = (o: Partial<Profile>): Profile => ({ ...baseProfile, ...o });
const slots = (p: Profile, w = 3) => buildProgramme(p, { mas: 4 }).weeks[w - 1].sessions.flatMap((s) => s.session.parts ?? [s.session.slot]);
const speedDay = (p: Profile, w = 3) => buildProgramme(p, { mas: 4 }).weeks[w - 1].sessions.find((s) => (s.session.parts ?? [s.session.slot]).includes('speed'))!.session;

describe('position-specific GAA movement', () => {
  const positions: Position[] = ['goalkeeper', 'full-back-line', 'half-back-line', 'midfield', 'half-forward-line', 'full-forward-line'];

  test('each position gets its own movement block on the speed day', () => {
    const blocks = positions.map((position) => speedDay(P({ position })).blocks.find((b) => b.label === 'P')!.title);
    expect(new Set(blocks).size).toBe(6);
  });

  test('backs and goalkeepers always get the acceleration & COD day', () => {
    for (const w of [2, 3, 4]) {
      expect(speedDay(P({ position: 'full-back-line' }), w).title).toMatch(/^Acceleration/);
      expect(speedDay(P({ position: 'goalkeeper' }), w).title).toMatch(/^Acceleration/);
    }
    expect(speedDay(P({ position: 'midfield' }), 4).title).toMatch(/^Max Velocity/);
  });

  test('hurlers add rotational striking power', () => {
    expect(positionBlock('midfield', 'hurling').exercises.some((e) => e.tags.includes('rotation'))).toBe(true);
    expect(positionBlock('midfield', 'football').exercises.some((e) => e.tags.includes('rotation'))).toBe(false);
  });

  test('position shifts the gym week', () => {
    expect(slots(P({ position: 'goalkeeper', preferredSessions: 3 }))).toContain('plyo');
    expect(slots(P({ position: 'midfield', preferredSessions: 3 }))).not.toContain('plyo');
    expect(slots(P({ position: 'full-forward-line', preferredSessions: 3 }))).toContain('speed2');
  });
});

describe('player wants', () => {
  const ff = (wants: Profile['wants']) => P({ position: 'full-forward-line', wants });
  test('each want changes what is in the week', () => {
    const three = (wants: Profile['wants']) => slots({ ...ff(wants), preferredSessions: 3 });
    expect(three(['speed'])).toContain('plyo');
    expect(three([])).not.toContain('plyo');
    expect(three(['strength'])).toContain('upper');
    expect(three([])).not.toContain('upper');
  });
  test('shorter sessions really are shorter', () => {
    const total = (p: Profile) => buildProgramme(p, { mas: 4 }).weeks[2].sessions.reduce((t, s) => t + s.session.durationMin, 0);
    expect(total(P({ wants: ['short-sessions'] }))).toBeLessThan(total(P({ wants: [] })));
  });
  test('older profiles without wants fall back to their goal', () => {
    expect(slots(P({ position: 'full-forward-line', wants: [], goal: 'speed-power', preferredSessions: 3 }))).toContain('plyo');
  });
});

describe('MAS from the 1200 m test', () => {
  const r = (testId: string, value: number, date: string): TestResult => ({ id: `${testId}-${date}`, testId, date, value, notes: '', createdAt: `${date}T10:00:00Z` });
  test('uses the latest 1200 m result', () => {
    expect(latestMas([r('time-trial-1200', 300, '2026-01-05'), r('time-trial-1200', 275, '2026-02-10')])).toBeCloseTo(1200 / 275, 4);
  });
  test('ignores implausible values', () => {
    expect(latestMas([r('time-trial-1200', 30, '2026-02-10'), r('time-trial-1200', 300, '2026-01-05')])).toBe(4);
    expect(latestMas([])).toBeNull();
  });
});

describe('progression advice (response-based)', () => {
  const programme = buildProgramme(baseProfile, { mas: 4 });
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
    const easierDays = week2.filter((s) => s.session.targetRpe[1] <= 8).slice(0, 2);
    expect(easierDays).toHaveLength(2);
    const c = { ...allWeek1, ...Object.fromEntries(easierDays.map((s) => [s.session.id, completion(s.session.id, 10, '2026-01-14')])) };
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
