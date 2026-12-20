/**
 * Progressive overload suggestions for gym sessions.
 *
 * Two methods, both standard strength-coaching practice (not research-validated
 * prescriptions for every player):
 *
 *  1. Tested lifts (front squat, bench press, trap bar deadlift): an estimated
 *     1RM is taken from the athlete's 3RM (Epley: 1RM ≈ 3RM × 1.1). Week 1 starts
 *     at the load that leaves ~3 reps in reserve at the bottom of the rep range:
 *     %1RM = 1 / (1 + (reps + 3) / 30). Then a wave: +2.5 kg a week within each
 *     block (+1.25 kg for bench), and each new block starts 2.5 kg (1.25 kg) above
 *     the last block's start. Rule: if you can't keep the target reps in reserve,
 *     repeat last week's weight. Week 12's retest resets the figures.
 *
 *  2. Everything else that is loaded: "double progression" — reps climb through
 *     the range across each 4-week block, then the load goes up (2.5 kg on a
 *     bar, the next dumbbell up).
 *
 * Reps in reserve fall through the plan: 3 (weeks 1–2), 2 (3–6), 1 (7–11).
 * Bodyweight exercises progress by reps; power exercises only add load while
 * every rep stays fast. Warm-ups, mobility and isometrics get no figures.
 */
import type { Exercise, ExerciseGroup } from '@/types/core';

export type LiftId = 'front-squat' | 'bench' | 'trap-bar';

/** Latest 3RM (kg) for each tested lift. */
export type LiftMaxes = Partial<Record<LiftId, number>>;

export const LIFT_TEST_IDS: Record<LiftId, string> = {
  'front-squat': 'front-squat-3rm',
  bench: 'bench-3rm',
  'trap-bar': 'trap-bar-3rm',
};

/** Exercises whose load can be set from a tested lift, and the share of that lift's 1RM to use (null = use the reps formula). */
const FROM_TESTED: Record<string, { lift: LiftId; fixedPct?: number }> = {
  'Barbell front squat': { lift: 'front-squat' },
  'Barbell bench press': { lift: 'bench' },
  'Trap bar deadlift': { lift: 'trap-bar' },
  'Elevated trap bar deadlift': { lift: 'trap-bar', fixedPct: 0.85 }, // "3 × 3 at 85%" on the sheet
};

export const e1rmFrom3RM = (kg: number) => kg * (1 + 3 / 30);
export const pctFor = (reps: number, rir: number) => 1 / (1 + (reps + rir) / 30);
const floorTo = (kg: number, step = 2.5) => Math.floor(kg / step) * step;
const fmtKg = (kg: number) => `${Number(kg.toFixed(2))} kg`;

/** Suggested working load (kg) for a tested lift in a given week. */
export function testedLoad(lift: LiftId, threeRm: number, reps: number, week: number): number {
  const step = lift === 'bench' ? 1.25 : 2.5;
  const start = e1rmFrom3RM(threeRm) * pctFor(reps, 3);
  const block = week <= 4 ? 0 : week <= 8 ? 1 : 2;
  const wib = week <= 8 ? (week - 1) % 4 : week - 9;
  return floorTo(start + step * block + step * wib, step === 1.25 ? 1.25 : 2.5);
}

export function rirForWeek(week: number): number {
  if (week <= 2) return 3;
  if (week <= 6) return 2;
  return 1;
}

/** Week within the 4-week block (0–3); weeks 9–11 stay at the top of the range. */
const weekInBlock = (week: number) => (week >= 9 ? 3 : (week - 1) % 4);

/** First rep number or range in a prescription, e.g. "8–12, heavy" → [8, 12]. */
export function repRange(reps: string): [number, number] | null {
  const m = /(\d+)(?:\s*–\s*(\d+))?/.exec(reps);
  if (!m) return null;
  const lo = Number(m[1]);
  return [lo, m[2] ? Number(m[2]) : lo];
}

/** Rep target for the week: climbs from the bottom to the top of the range across the block. */
export function repTarget(range: [number, number], week: number): number {
  const [lo, hi] = range;
  if (lo === hi) return lo;
  const steps = [0, 1 / 3, 2 / 3, 1];
  return Math.round(lo + (hi - lo) * steps[weekInBlock(week)]);
}

/** Bodyweight exercises progress by reps or a harder variation, not by kg. */
export const isBodyweight = (e: Exercise) =>
  /push-up|chin-up|pull-up|sit-up|downward dog|bar hang|plank|bridge|hamstring curl|aeroplane|kneeling hinge|kickstand hinge|hinge swings|hip lock|copenhagen|rdl variation/i.test(e.name);
export const isMedBall = (e: Exercise) => /med ball|medicine ball|medball/i.test(e.name);
const isLoaded = (e: Exercise) => !isBodyweight(e);
const sideNote = (reps: string) => (/each side/.test(reps) ? ' each side' : '');

/**
 * The suggestion shown for one exercise in a given week, or undefined when
 * figures don't apply (warm-ups, mobility, isometrics, tests, speed drills).
 */
export function overloadSuggestion(e: Exercise, groupKind: ExerciseGroup['kind'], week: number, maxes: LiftMaxes = {}): string | undefined {
  if (groupKind === 'warmup' || groupKind === 'test') return undefined;
  const has = (t: string) => e.tags.includes(t as never);
  if (has('mobility') || has('activation') || has('isometric') || has('acceleration') || has('max-velocity')) return undefined;
  // Footwork, shuffles and anything measured in metres are drills, not lifts.
  if (has('change-of-direction') || /\d\s*m\b/.test(e.reps)) return undefined;

  const range = repRange(e.reps);
  const rir = rirForWeek(week);
  const tested = FROM_TESTED[e.name];

  // Power and jumps: speed first.
  if (has('power') || has('plyometric')) {
    if (isBodyweight(e) || /jump|bound|hop|pogo|switch/i.test(e.name) && !/dumbbell|trap bar|barbell/i.test(e.name))
      return `Week ${week}: ${e.sets} × ${e.reps} — every rep maximal and crisp. Quality, not more reps.`;
    if (isMedBall(e)) return `Week ${week}: ${e.sets} × ${e.reps} — throw as hard as you can; use the next ball up only if every throw stays fast.`;
    if (tested?.fixedPct && maxes[tested.lift]) {
      const kg = floorTo(e1rmFrom3RM(maxes[tested.lift]!) * tested.fixedPct);
      return `Week ${week}: ${e.sets} × ${range?.[0] ?? e.reps} @ ${fmtKg(kg)} (85% of your estimated max). Move it fast.`;
    }
    return `Week ${week}: ${e.sets} × ${range?.[0] ?? e.reps} — add 2.5 kg only if every rep last week was fast.`;
  }

  if (!range) {
    // "Max reps" etc.
    return `Week ${week}: beat last week's total reps by 1–2.`;
  }
  const reps = repTarget(range, week);
  const target = `${e.sets} × ${reps}${sideNote(e.reps)}`;

  // Tested lift → kg figure, rising week to week.
  if (tested && maxes[tested.lift]) {
    const kg = testedLoad(tested.lift, maxes[tested.lift]!, range[0], week);
    const prev = week > 1 ? testedLoad(tested.lift, maxes[tested.lift]!, range[0], week - 1) : null;
    const change = prev === null ? '' : kg > prev ? ` (+${fmtKg(kg - prev)} on last week)` : kg < prev ? ' (new block — a little lighter, then build again)' : ' (same as last week)';
    return `Week ${week}: ${e.sets} × ${range[0]}${sideNote(e.reps)} @ ${fmtKg(kg)}${change}. Keep about ${rir} rep${rir > 1 ? 's' : ''} in reserve — if you can't, repeat last week's weight.`;
  }
  if (tested) {
    return `Week ${week}: ${target} at a weight you could lift about ${reps + rir} times. Do the Testing Day to get exact kg.`;
  }

  if (!isLoaded(e)) {
    const [lo, hi] = range;
    if (lo === hi) return `Week ${week}: ${target}. Slow and controlled — when every rep feels easy, add 1 rep a week or make it harder (slower lowering, longer lever).`;
    return `Week ${week}: ${target}. Once you hit ${e.sets} × ${hi} with good form, add load (vest or backpack) or a harder variation.`;
  }

  const atTop = reps === range[1];
  const step = /dumbbell|hammer|curl/i.test(e.name) ? 'go up to the next dumbbell' : /cable|rope/i.test(e.name) ? 'go up one plate on the stack' : 'add 2.5 kg';
  if (week === 1 || week === 5) {
    return `Week ${week}: ${target} — ${week === 1 ? 'pick a starting weight' : 'new block: start at a weight'} you could lift about ${reps + rir} times. Then follow the weekly targets.`;
  }
  return atTop
    ? `Week ${week}: ${target} — top of the range. If you get every rep with ${rir} in reserve, ${step} next week.`
    : `Week ${week}: ${target} at the same weight as last week (about ${rir} rep${rir > 1 ? 's' : ''} in reserve). Next week: one more rep.`;
}

/** Starting weight (kg) for a tested lift in a given week, when the player has a 3RM. */
export function testedStartKg(name: string, maxes: LiftMaxes, reps: number, week: number): number | null {
  const t = FROM_TESTED[name];
  if (!t || !maxes[t.lift]) return null;
  if (t.fixedPct) return floorTo(e1rmFrom3RM(maxes[t.lift]!) * t.fixedPct);
  return testedLoad(t.lift, maxes[t.lift]!, reps, week);
}

/**
 * One short line for busy screens: the week's key target without the
 * explanation (the full suggestion stays in the expanded details).
 *   "Week 2: 3 × 7 at a weight you could lift about 10 times. Do the…" → "3 × 7 at a weight you could lift about 10 times"
 *   "Week 2: 3 × 3 — every rep maximal and crisp. Quality…"            → "Every rep maximal and crisp"
 */
export function shortSuggestion(text: string): string {
  const body = text.replace(/^Week \d+:\s*/, '').replace(/\s*\(about \d+ reps? in reserve\)/, '');
  const parts = body
    .split(/\.\s+|\s+—\s+/)
    .map((p) => p.trim().replace(/\.$/, ''))
    .filter(Boolean);
  const pureVolume = /^\d+ × [\d–]+( each (side|leg|arm))?$/;
  const pick = parts.find((p) => !pureVolume.test(p)) ?? parts[0] ?? '';
  return pick.charAt(0).toUpperCase() + pick.slice(1);
}
