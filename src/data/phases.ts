/**
 * The 12-week off-season, following the player's running sheets:
 *
 *  Weeks 1–4   Block 1   baseline tests, first running block (110–120% MAS intervals, 80% MAS aerobic)
 *  Weeks 5–8   Block 2   harder running block (120% MAS intervals, 85% MAS aerobic, longer tempo)
 *  Weeks 9–11  Hold      week-8 running level held while speed and strength sharpen (not on the sheets — FORGE assumption)
 *  Week 12     Retest    1200 m and strength retests
 */
import type { Phase } from '@/types';

export const PHASES: Phase[] = [
  {
    id: 'base',
    name: 'Block 1',
    weeks: [1, 2, 3, 4],
    focus: 'Baseline tests and the first running block',
    description:
      'Week 1 sets your baselines: the 1200 m test (your MAS) and a 3RM testing day. Running starts at 110–120% of MAS for short intervals and 80% for aerobic capacity, adding a little each week.',
  },
  {
    id: 'develop',
    name: 'Block 2',
    weeks: [5, 6, 7, 8],
    focus: 'Harder running, heavier lifting',
    description:
      'Intervals move to 120% of MAS with shorter rests, aerobic capacity to 85% of MAS and tempo sets get longer. Strength work builds to heavier loads.',
  },
  {
    id: 'intensify',
    name: 'Hold',
    weeks: [9, 10, 11],
    focus: 'Hold the running level, sharpen speed and power',
    description:
      'Your sheets stop at week 8, so FORGE holds the week-8 running level here while speed and strength sessions continue. Confirm with your coach.',
  },
  {
    id: 'express',
    name: 'Retest',
    weeks: [12],
    focus: 'Retest and hand over to pre-season',
    description: 'Repeat the 1200 m test and the 3RM testing day, and compare only with your own week 1 results.',
  },
];

/** No planned unload weeks on the player's sheets; the daily check-in adjusts load when needed. */
export const UNLOAD_WEEKS: number[] = [];

/** Kept for compatibility; no taper on the player's sheets. */
export const TAPER: Record<number, number> = {};

export const WEEK_THEMES: Record<number, string> = {
  1: 'Baseline — 1200 m test, 3RM testing day and the first running sessions.',
  2: 'Block 1 — +2 m on every interval rep, one more tempo rep.',
  3: 'Block 1 — an extra rep on the final interval set; more aerobic reps.',
  4: 'Block 1 peak — the most volume of the first block.',
  5: 'Block 2 begins — intervals at 120% of MAS, aerobic at 85%.',
  6: 'Block 2 — +2 m on every interval rep, one more tempo rep.',
  7: 'Block 2 — extra reps on interval and aerobic sets.',
  8: 'Block 2 peak — the hardest running week of the plan.',
  9: 'Hold — week-8 running level, sharpen speed and strength.',
  10: 'Hold — keep quality high; no running increases.',
  11: 'Hold — last full week before retesting.',
  12: 'Retest — 1200 m and 3RM retests; compare with week 1.',
};

export const WEEK_OBJECTIVES: Record<number, string> = {
  1: 'Record your 1200 m time and 3RM lifts. Everything else at controlled effort.',
  2: 'Hit every interval distance; keep tempo relaxed.',
  3: 'Handle the extra reps without missing distances.',
  4: 'Finish block 1 strong — every rep on target.',
  5: 'Adjust to 120% of MAS; it should feel hard but repeatable.',
  6: 'Keep distances consistent as reps rise.',
  7: 'Hold quality through the extra reps.',
  8: 'Toughest week — protect sleep and recovery.',
  9: 'Same running as week 8; make speed work sharp.',
  10: 'Quality over quantity.',
  11: 'Arrive at week 12 fresh.',
  12: 'Retest fresh and compare only with your own earlier results.',
};

export function phaseForWeek(week: number): Phase {
  const w = Math.min(12, Math.max(1, week));
  return PHASES.find((p) => p.weeks.includes(w)) ?? PHASES[0];
}
