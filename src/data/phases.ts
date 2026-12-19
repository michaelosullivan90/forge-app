/**
 * The four blocks of the 12-week off-season engine.
 *
 *  Weeks 1–3  Base       aerobic base, movement competency, strength foundations, tolerance
 *  Weeks 4–6  Develop    aerobic intervals, heavier strength, controlled speed; week 6 unload + retest
 *  Weeks 7–9  Intensify  high-intensity intervals, repeated efforts, advanced strength/power
 *  Weeks 10–12 Express   repeated sprints for ready athletes, power, volume tapering, reassessment
 */
import type { Phase } from '@/types';

export const PHASES: Phase[] = [
  {
    id: 'base',
    name: 'Base',
    weeks: [1, 2, 3],
    focus: 'Aerobic base, movement quality, strength foundations',
    description:
      'Record your baseline, then build manageable running volume with easy aerobic runs and controlled tempo. Lifts are learned with plenty in reserve. Short accelerations start straight away with full recovery, and landing skills come before jumping.',
  },
  {
    id: 'develop',
    name: 'Develop',
    weeks: [4, 5, 6],
    focus: 'Aerobic intervals, heavier strength, controlled speed',
    description:
      'Running moves to longer aerobic intervals. Strength shifts to heavier sets of 4–6 reps. Sprints lengthen and controlled top-speed build-ups appear. Week 6 is an unload with a mid-point time trial that updates your running targets.',
  },
  {
    id: 'intensify',
    name: 'Intensify',
    weeks: [7, 8, 9],
    focus: 'High-intensity intervals, repeated efforts, power',
    description:
      'Harder, shorter intervals near your maximal aerobic speed, then game-like repeated efforts. Strength becomes heavier and lower-rep, with power work first in each gym session. Speed exposure continues.',
  },
  {
    id: 'express',
    name: 'Express',
    weeks: [10, 11, 12],
    focus: 'Repeated sprints, power, freshness, reassessment',
    description:
      'Ready athletes add true repeated-sprint sets. Volume comes down in weeks 11–12 while intensity is kept, so you reassess fresh in week 12 and hand over to club pre-season.',
  },
];

/** Planned unload week (about 40% less volume). */
export const UNLOAD_WEEKS = [6];

/** Volume multiplier for the taper at the end of the block. */
export const TAPER: Record<number, number> = { 11: 0.75, 12: 0.6 };

export const WEEK_THEMES: Record<number, string> = {
  1: 'Baseline & familiarisation — record your starting point and learn the movements.',
  2: 'Build tolerance — easy volume and controlled tempo, lifts with reps in reserve.',
  3: 'Base peak — slightly more running and an extra set, still nothing maximal.',
  4: 'Develop begins — longer aerobic intervals and heavier strength sets.',
  5: 'Develop volume — one more interval or a longer rep; strength loads rise.',
  6: 'Unload & mid-point retest — less volume so the work can settle; update your targets.',
  7: 'Intensify begins — short intervals near your maximal aerobic speed.',
  8: 'Intensify volume — harder 15/15 format; heavier, lower-rep strength.',
  9: 'Repeated efforts — game-like efforts with short recoveries; power first in the gym.',
  10: 'Express — the most specific conditioning of the block, at full quality.',
  11: 'Sharpen — about 25% less volume, intensity kept.',
  12: 'Reassess — reduced volume, retest and prepare for club pre-season.',
};

export const WEEK_OBJECTIVES: Record<number, string> = {
  1: 'Complete baseline tests and every session with good technique. Nothing should feel maximal except the tests.',
  2: 'Finish every run feeling you could do more. Lifts at about 3–4 reps in reserve.',
  3: 'Hold the same running quality with a little more volume.',
  4: 'Run aerobic intervals at an even pace; start heavier strength work with 2–3 reps in reserve.',
  5: 'Repeat the interval quality with one extra rep or longer reps.',
  6: 'Recover, retest the 2 km time trial and update your targets.',
  7: 'Hit your target distance on every short interval.',
  8: 'Keep distances consistent as the format gets harder.',
  9: 'Repeat efforts with sharp starts; end a set if your speed clearly drops.',
  10: 'Express quality: fast sprints, fast lifts, consistent repeated efforts.',
  11: 'Keep intensity, reduce volume, arrive fresher each session.',
  12: 'Retest fresh and compare only with your own week 1 and week 6 results.',
};

export function phaseForWeek(week: number): Phase {
  const w = Math.min(12, Math.max(1, week));
  return PHASES.find((p) => p.weeks.includes(w)) ?? PHASES[0];
}
