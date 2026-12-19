/**
 * Starting pathway, training capacity and weekly structure decisions.
 *
 * Key principle: the pathway label (Club Development / Performance) controls
 * exercise complexity and how specific/advanced the conditioning gets. VOLUME
 * is controlled by capacity — the player's running base and fitness — so a
 * Performance player coming back from a break is not given more volume just
 * because of a label.
 */
import type { Capacity, Equipment, Experience, FitnessLevel, GymAccess, Pathway, Profile, SlotKey, Weekday } from '@/types';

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

export function maxSessionsFor(p: Pick<Profile, 'pathway' | 'experience'>): number {
  if (p.pathway === 'performance') return 6;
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
  notes: string[];
}

/**
 * Chooses the week's sessions. The speed + lower-strength day is always kept
 * (it carries speed and strength); the conditioning day is dropped when club
 * training already uses the demanding-day budget. Extra days get low-load
 * sessions, never extra hard ones.
 */
export function weeklyStructure(p: Profile): WeeklyStructure {
  const notes: string[] = [];
  const available = forgeDays(p).length;
  const count = Math.max(0, Math.min(p.preferredSessions, available, maxSessionsFor(p)));
  const highForge = Math.max(1, demandingDayBudget(p) - p.clubTrainingDays.length);
  const includeConditioning = highForge >= 2;

  if (!includeConditioning && p.clubTrainingDays.length > 0) {
    notes.push(
      `Your ${p.clubTrainingDays.length} club session${p.clubTrainingDays.length > 1 ? 's' : ''} count as demanding days, so FORGE drops its own hard conditioning day and keeps speed, strength and aerobic work.`,
    );
  }
  if (p.preferredSessions > available) {
    notes.push(`You asked for ${p.preferredSessions} sessions but only ${available} non-club days are available.`);
  }
  if (p.preferredSessions > maxSessionsFor(p)) {
    notes.push(`Your pathway uses up to ${maxSessionsFor(p)} FORGE sessions a week. Extra days stay as rest.`);
  }

  const order: SlotKey[] = ['speed-lower', ...(includeConditioning ? (['conditioning'] as SlotKey[]) : []), 'aerobic-upper', 'strength-power', 'aerobic-easy', 'recovery'];
  return { slots: order.slice(0, count), notes };
}
