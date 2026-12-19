/**
 * Response-based progression advice.
 *
 * Looks at how the athlete is actually responding over the last 7 days and
 * recommends whether to progress, hold, or reduce. It never silently changes
 * the plan — it explains what it saw and what to do, so the athlete (and
 * coach) stay in control. Thresholds are provisional.
 */
import type { CheckIn, Completion, Profile, Programme } from '@/types';
import { addDays, dateForSession } from '@/utils/date';
import { getSessionById } from './programme';

export const ADAPT_THRESHOLDS = {
  windowDays: 7,
  /** Rated this many points above the top of the target range counts as "harder than intended". */
  overshoot: 2,
  /** Rated this many points below the bottom of the target range counts as "easier than intended". */
  undershoot: 2,
  /** Minimum sessions/check-ins needed before advising. */
  minSignals: 2,
  minAdherence: 0.5,
} as const;

export type AdviceStatus = 'progress' | 'hold' | 'reduce' | 'insufficient';

export interface Advice {
  status: AdviceStatus;
  title: string;
  reasons: string[];
}

export function progressionAdvice(input: {
  profile: Profile;
  programme: Programme;
  completions: Record<string, Completion>;
  checkIns: Record<string, CheckIn>;
  today: string;
  currentWeek: number;
}): Advice {
  const { profile, programme, completions, checkIns, today, currentWeek } = input;
  const from = addDays(today, -ADAPT_THRESHOLDS.windowDays);
  const inWindow = (d: string) => d > from && d <= today;

  const recent = Object.values(completions).filter((c) => inWindow(c.date));
  const rated = recent
    .map((c) => ({ c, s: getSessionById(programme, profile, c.sessionId) }))
    .filter((x): x is { c: Completion; s: NonNullable<typeof x.s> } => x.s !== null);
  const harder = rated.filter(({ c, s }) => c.rpe >= s.targetRpe[1] + ADAPT_THRESHOLDS.overshoot);
  const easier = rated.filter(({ c, s }) => c.rpe <= s.targetRpe[0] - ADAPT_THRESHOLDS.undershoot);

  const recentCheckIns = Object.values(checkIns).filter((c) => inWindow(c.date));
  const stops = recentCheckIns.filter((c) => c.recommendation.level === 'stop');
  const poor = recentCheckIns.filter((c) => c.recommendation.level === 'recovery');

  // Adherence in the previous programme week.
  let adherenceReason: string | null = null;
  const prevWeek = programme.weeks[currentWeek - 2];
  if (prevWeek) {
    const due = prevWeek.sessions.filter((s) => dateForSession(profile.startDate, prevWeek.week, s.weekday) <= today);
    const done = due.filter((s) => completions[s.session.id]).length;
    if (due.length > 0 && done / due.length < ADAPT_THRESHOLDS.minAdherence) {
      adherenceReason = `You completed ${done} of ${due.length} sessions in week ${prevWeek.week}. Repeat the key sessions (speed + strength and conditioning) at the same level before moving on.`;
    }
  }

  if (stops.length > 0) {
    return {
      status: 'reduce',
      title: 'Pause progression',
      reasons: ['A recent check-in flagged pain or illness. Get it reviewed before returning to progressive training.'],
    };
  }
  if (poor.length >= ADAPT_THRESHOLDS.minSignals) {
    return {
      status: 'reduce',
      title: 'Reduce and recover',
      reasons: [
        `${poor.length} check-ins in the last week suggested recovery. Use the reduced versions of demanding sessions this week and hold your loads. If this continues, talk to your coach.`,
      ],
    };
  }
  const holdReasons: string[] = [];
  if (harder.length >= ADAPT_THRESHOLDS.minSignals) {
    const ex = harder[0];
    holdReasons.push(
      `${harder.length} sessions felt much harder than intended (e.g. ${ex.s.title}: rated ${ex.c.rpe}/10 vs target ${ex.s.targetRpe[0]}–${ex.s.targetRpe[1]}). Keep this week’s loads and running volume rather than progressing.`,
    );
  }
  if (adherenceReason) holdReasons.push(adherenceReason);
  if (holdReasons.length) return { status: 'hold', title: 'Hold progression', reasons: holdReasons };

  if (rated.length < ADAPT_THRESHOLDS.minSignals) {
    return { status: 'insufficient', title: 'Building your picture', reasons: ['Rate a couple more sessions so FORGE can tell how you are responding.'] };
  }
  if (easier.length >= ADAPT_THRESHOLDS.minSignals) {
    return {
      status: 'progress',
      title: 'Ready to progress',
      reasons: ['Sessions are feeling easier than intended. Add a little load to your lifts while staying within the reps-in-reserve targets. Running volume still follows the plan.'],
    };
  }
  return { status: 'progress', title: 'On track', reasons: ['Your session ratings and check-ins match the plan. Progress as written.'] };
}
