import { describe, expect, test } from '@jest/globals';
import type { CheckInAnswers } from '@/types';
import { evaluateCheckIn, poorIndicators, readinessScore } from '../wellness';

/** A well-recovered athlete: every marker in a normal range. */
const normal: CheckInAnswers = {
  sleep: 4,
  fatigue: 2,
  soreness: 2,
  stress: 2,
  mood: 4,
  readiness: 4,
  pain: 'none',
  recentLoad: 'light',
  illness: 'none',
};

const withAnswers = (overrides: Partial<CheckInAnswers>) => ({ ...normal, ...overrides });

describe('wellness rules engine', () => {
  test('normal readiness keeps the planned session', () => {
    const r = evaluateCheckIn({ answers: normal, plannedIntensity: 'high' });
    expect(r.level).toBe('proceed');
    expect(r.alternative).toBe('planned');
    expect(r.allowPlanned).toBe(true);
    expect(r.safetyWarning).toBeNull();
    expect(r.reasons.map((x) => x.ruleId)).toEqual(['default']);
    expect(r.readinessScore).toBeGreaterThan(60);
  });

  test('isolated poor sleep does not cancel the session', () => {
    const r = evaluateCheckIn({ answers: withAnswers({ sleep: 1 }), plannedIntensity: 'high' });
    expect(r.level).toBe('proceed');
    expect(r.alternative).toBe('planned');
    expect(r.poorIndicators).toEqual(['Poor sleep']);
    expect(r.reasons.some((x) => x.ruleId === 'isolated-marker')).toBe(true);
  });

  test('accumulated fatigue suggests a recovery session but still allows the plan', () => {
    const r = evaluateCheckIn({
      answers: withAnswers({ sleep: 2, fatigue: 5, soreness: 4, readiness: 2 }),
      plannedIntensity: 'high',
    });
    expect(r.level).toBe('recovery');
    expect(r.alternative).toBe('recovery');
    expect(r.allowPlanned).toBe(true);
    expect(r.reasons.some((x) => x.ruleId === 'accumulated-fatigue')).toBe(true);
    expect(r.poorIndicators.length).toBeGreaterThanOrEqual(3);
  });

  test('two poor markers before a high session suggests a reduced session', () => {
    const r = evaluateCheckIn({ answers: withAnswers({ fatigue: 4, soreness: 4 }), plannedIntensity: 'high' });
    expect(r.level).toBe('modify');
    expect(r.alternative).toBe('reduced');
  });

  test('two poor markers before a low session keeps the plan', () => {
    const r = evaluateCheckIn({ answers: withAnswers({ fatigue: 4, soreness: 4 }), plannedIntensity: 'low' });
    expect(r.level).toBe('proceed');
    expect(r.reasons[0].ruleId).toBe('several-poor-markers');
    expect(r.reasons[0].reason).toMatch(/^Two recovery markers/);
  });

  test('recent hard training before a high session suggests a reduced version', () => {
    const r = evaluateCheckIn({ answers: withAnswers({ recentLoad: 'hard' }), plannedIntensity: 'high' });
    expect(r.level).toBe('modify');
    expect(r.alternative).toBe('reduced');
    expect(r.reasons.some((x) => x.ruleId === 'hard-session-review')).toBe(true);
  });

  test('recent hard training before a moderate session proceeds with a note', () => {
    const r = evaluateCheckIn({ answers: withAnswers({ recentLoad: 'hard' }), plannedIntensity: 'moderate' });
    expect(r.level).toBe('proceed');
    expect(r.reasons[0].ruleId).toBe('hard-session-review');
  });

  test('a recent match triggers match recovery before a demanding session', () => {
    const r = evaluateCheckIn({ answers: withAnswers({ recentLoad: 'match' }), plannedIntensity: 'high' });
    expect(r.level).toBe('recovery');
    expect(r.alternative).toBe('recovery');
    expect(r.allowPlanned).toBe(true);
    expect(r.reasons.some((x) => x.ruleId === 'match-recovery')).toBe(true);
  });

  test('a recent match before an already-light day keeps the plan', () => {
    const r = evaluateCheckIn({ answers: withAnswers({ recentLoad: 'match' }), plannedIntensity: 'low' });
    expect(r.level).toBe('proceed');
  });

  test('significant pain stops training and cannot be overridden', () => {
    const r = evaluateCheckIn({ answers: withAnswers({ pain: 'significant' }), plannedIntensity: 'low' });
    expect(r.level).toBe('stop');
    expect(r.alternative).toBe('rest');
    expect(r.allowPlanned).toBe(false);
    expect(r.safetyWarning).not.toBeNull();
    expect(r.readinessScore).toBeUndefined();
    expect(r.reasons.map((x) => x.ruleId)).toEqual(['pain-significant']);
  });

  test('worsening pain stops training even when every other marker is excellent', () => {
    const r = evaluateCheckIn({
      answers: { sleep: 5, fatigue: 1, soreness: 1, stress: 1, mood: 5, readiness: 5, pain: 'worsening', recentLoad: 'rest', illness: 'none' },
      plannedIntensity: 'high',
    });
    expect(r.level).toBe('stop');
    expect(r.allowPlanned).toBe(false);
    expect(r.reasons[0].ruleId).toBe('pain-worsening');
    expect(r.reasons[0].isSafety).toBe(true);
  });

  test('safety rules take priority over workload rules', () => {
    const r = evaluateCheckIn({ answers: withAnswers({ pain: 'worsening', recentLoad: 'match' }), plannedIntensity: 'high' });
    expect(r.level).toBe('stop');
    expect(r.reasons.every((x) => x.isSafety)).toBe(true);
  });

  test('systemic illness stops training; minor illness suggests recovery', () => {
    expect(evaluateCheckIn({ answers: withAnswers({ illness: 'systemic' }), plannedIntensity: 'moderate' }).level).toBe('stop');
    const minor = evaluateCheckIn({ answers: withAnswers({ illness: 'minor' }), plannedIntensity: 'high' });
    expect(minor.level).toBe('recovery');
    expect(minor.allowPlanned).toBe(true);
  });

  test('mild pain proceeds with a monitoring note and counts as an indicator', () => {
    const r = evaluateCheckIn({ answers: withAnswers({ pain: 'mild' }), plannedIntensity: 'high' });
    expect(r.level).toBe('proceed');
    expect(r.reasons.some((x) => x.ruleId === 'pain-mild')).toBe(true);
    expect(r.poorIndicators).toContain('Mild pain');
  });

  test('a planned rest day stays a rest day', () => {
    const r = evaluateCheckIn({ answers: withAnswers({ fatigue: 5, soreness: 5, sleep: 1 }), plannedIntensity: null });
    expect(r.level).toBe('proceed');
    expect(r.alternative).toBe('rest');
    expect(r.headline).toMatch(/rest day/i);
  });

  test('the most restrictive non-safety rule wins', () => {
    // hard session (modify) + accumulated fatigue (recovery) → recovery
    const r = evaluateCheckIn({
      answers: withAnswers({ recentLoad: 'hard', fatigue: 5, soreness: 5, sleep: 1 }),
      plannedIntensity: 'high',
    });
    expect(r.level).toBe('recovery');
    expect(r.reasons.map((x) => x.ruleId)).toEqual(expect.arrayContaining(['hard-session-review', 'accumulated-fatigue']));
    expect(r.reasons[0].ruleId).toBe('accumulated-fatigue'); // deciding rule listed first
  });

  test('readiness score is bounded and monotonic', () => {
    const best = readinessScore({ ...normal, sleep: 5, fatigue: 1, soreness: 1, stress: 1, mood: 5, readiness: 5 });
    const worst = readinessScore({ ...normal, sleep: 1, fatigue: 5, soreness: 5, stress: 5, mood: 1, readiness: 1 });
    expect(best).toBe(100);
    expect(worst).toBe(0);
    expect(readinessScore(normal)).toBeGreaterThan(worst);
  });

  test('poor indicator thresholds', () => {
    expect(poorIndicators(normal)).toEqual([]);
    expect(poorIndicators(withAnswers({ stress: 4, mood: 2 }))).toEqual(['High stress', 'Low mood']);
  });
});
