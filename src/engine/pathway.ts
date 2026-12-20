/**
 * Starting pathway, training capacity and weekly structure decisions.
 *
 * Key principle: the pathway label (Club Development / Performance) controls
 * exercise complexity and how specific/advanced the conditioning gets. VOLUME
 * is controlled by capacity — the player's running base and fitness — so a
 * Performance player coming back from a break is not given more volume just
 * because of a label.
 */
import type { Capacity, Equipment, Experience, FitnessLevel, GymAccess, Pathway, PlayerWant, Profile, SlotKey, Weekday } from '@/types';
import { DEFAULT_MAX_SPEED } from './running';
import { buildWeek, isRunKey, type PlanInput } from './weekPlan';

export function recommendPathway(experience: Experience, fitness: FitnessLevel): Pathway {
  if (experience === 'novice') return 'club';
  if (fitness === 'high') return 'performance';
  if (experience === 'advanced' && fitness === 'solid') return 'performance';
  return 'club';
}

export function pathwayReason(experience: Experience, fitness: FitnessLevel): string {
  const p = recommendPathway(experience, fitness);
  if (p === 'performance') {
    return 'You report solid training experience and a good current fitness level, so you can use more complex lifts and more specific conditioning. Your running volume still depends on your recent running.';
  }
  if (experience === 'novice') {
    return 'You are newer to structured strength training, so Club Development starts with simpler lifts and introduces faster running and jumping gradually.';
  }
  return 'Club Development builds your base first with conservative progressions. You can switch pathway in your profile at any time.';
}

const BASE_SCORE = { low: 0, moderate: 1, high: 2 } as const;
const FIT_SCORE = { building: 0, solid: 1, high: 2 } as const;

/** Capacity from running base + fitness; novices are capped at moderate. */
export function capacityFor(p: Pick<Profile, 'runningBase' | 'fitnessLevel' | 'experience'>): Capacity {
  const score = BASE_SCORE[p.runningBase] + FIT_SCORE[p.fitnessLevel];
  const cap: Capacity = score <= 1 ? 'low' : score <= 3 ? 'moderate' : 'high';
  return p.experience === 'novice' && cap === 'high' ? 'moderate' : cap;
}

export const CAPACITY_LABEL: Record<Capacity, string> = {
  low: 'Building base',
  moderate: 'Moderate base',
  high: 'Strong base',
};

/** True repeated sprints only for ready athletes. */
export function readyForRepeatedSprints(p: Pick<Profile, 'pathway' | 'experience' | 'runningBase' | 'fitnessLevel'>): boolean {
  return p.pathway === 'performance' && p.experience !== 'novice' && capacityFor(p) !== 'low';
}

export const GYM_ACCESS_EQUIPMENT: Record<GymAccess, Equipment[]> = {
  'full-gym': ['barbell', 'squat-rack', 'bench', 'trap-bar', 'dumbbells', 'kettlebell', 'pull-up-bar', 'cable', 'bands', 'box', 'medicine-ball', 'bike'],
  'basic-gym': ['barbell', 'squat-rack', 'bench', 'dumbbells', 'kettlebell', 'pull-up-bar', 'bands', 'box'],
  home: ['dumbbells', 'kettlebell', 'bands'],
  none: [],
};

export const MIN_TRAINING_DAYS = 3;

/** Most gym/speed sessions a week (running is chosen separately, 1–3). */
export function maxSessionsFor(p: Pick<Profile, 'pathway' | 'experience'>): number {
  if (p.pathway === 'performance') return 5;
  return p.experience === 'novice' ? 4 : 5;
}

export function recommendedSessions(p: Pick<Profile, 'pathway' | 'experience' | 'runningBase' | 'fitnessLevel' | 'clubTrainingDays'>): number {
  const cap = capacityFor(p);
  const base = cap === 'low' ? 3 : 4;
  return Math.max(3, base - (p.clubTrainingDays.length >= 2 ? 1 : 0));
}

/**
 * Maximum demanding lower-body days per week INCLUDING club training.
 * Two for most players; three only for strong-base Performance athletes.
 */
export function demandingDayBudget(p: Pick<Profile, 'pathway' | 'experience' | 'runningBase' | 'fitnessLevel'>): number {
  return p.pathway === 'performance' && capacityFor(p) === 'high' ? 3 : 2;
}

/** Days FORGE can use: available days that are not club days. */
export function forgeDays(p: Pick<Profile, 'trainingDays' | 'clubTrainingDays'>): Weekday[] {
  return p.trainingDays.filter((d) => !p.clubTrainingDays.includes(d));
}

export interface WeeklyStructure {
  slots: SlotKey[];
  /** Gym/speed sessions. */
  gym: SlotKey[];
  /** Running sessions. */
  runs: SlotKey[];
  notes: string[];
}

/** Wants implied by the older single "goal" answer, used when the player hasn't picked any wants. */
function wantsFor(p: Pick<Profile, 'wants' | 'goal'>): PlayerWant[] {
  if (p.wants && p.wants.length) return p.wants;
  if (p.goal === 'engine') return ['engine'];
  if (p.goal === 'speed-power') return ['speed'];
  if (p.goal === 'strength') return ['strength'];
  return [];
}

/** Everything the week planner needs for one week, derived from the profile. */
export function planInputFor(p: Profile, week: number, mas: number | null): { input: PlanInput; notes: string[] } {
  const notes: string[] = [];
  const available = forgeDays(p).length;
  const sessionsPerWeek = Math.max(1, Math.min(p.preferredSessions, available, maxSessionsFor(p), 5));
  const runningSessions = p.runningSessions ?? 2;
  const exclude: SlotKey[] = [];
  if (p.clubTrainingDays.length >= 2) {
    exclude.push('interval');
    notes.push(`Your ${p.clubTrainingDays.length} club sessions cover high-intensity running, so FORGE leaves out its interval session and keeps your extra running aerobic.`);
  }
  if (runningSessions === 3) notes.push('Three runs a week: FORGE spreads them out, cuts aerobic capacity to two sets, uses the lighter Power Primer instead of Plyometric Day and trims gym accessories. Intervals and main lifts stay full.');
  const hasGym = p.equipment.includes('barbell');
  if (!hasGym) notes.push('No barbell gym: strength days use your Minimal Equipment Pitch Prep session instead.');
  const reducedRunning = capacityFor(p) === 'low' && week <= 4;
  if (capacityFor(p) === 'low') notes.push('Low recent running: weeks 1–4 use the first two running sets only, so volume builds gradually.');
  if (p.preferredSessions > available) notes.push(`You asked for ${p.preferredSessions} gym sessions but only ${available} non-club days are available, so some running shares a day.`);
  if (mas === null) notes.push('No 1200 m result yet — the test comes first, then your running distances are set from it.');
  return {
    input: {
      week,
      sport: p.sport,
      position: p.position,
      wants: wantsFor(p),
      sessionsPerWeek,
      runningSessions,
      mas,
      maxSpeed: p.maxSpeedMps ?? DEFAULT_MAX_SPEED,
      exclude,
      hasGym,
      reducedRunning,
    },
    notes,
  };
}

/** The sessions a typical week contains (week 3), for previews and the structure options card. */
export function weeklyStructure(p: Profile, mas: number | null = 4): WeeklyStructure {
  const { input, notes } = planInputFor(p, 3, mas);
  const slots = buildWeek(input).map((i) => i.key);
  const runs = slots.filter(isRunKey);
  const gym = slots.filter((k) => !isRunKey(k) && k !== 'hips' && k !== 'hips2');
  return { slots, gym, runs, notes };
}

/** One-line summary of a week's structure, e.g. "Gym: Speed · Strength & power · Upper body. Hip mobility Tue + Thu. Running: Interval running · Aerobic capacity". */
export function structureSummary(w: Pick<WeeklyStructure, 'gym' | 'runs'>, label: (k: SlotKey) => string): string {
  return [`Gym: ${w.gym.map(label).join(' · ')}`, 'Hip mobility: Tue + Thu', `Running: ${w.runs.length ? w.runs.map(label).join(' · ') : 'none'}`].join('\n');
}
