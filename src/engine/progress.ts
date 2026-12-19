/**
 * Adherence, history and milestone calculations for the Today and Progress screens.
 * Completions are keyed by the *planned* session id, so doing a reduced or
 * recovery variant still counts for that day and can never be recorded twice.
 */
import type { Completion, Profile, Programme, ScheduledSession, TestResult } from '@/types';
import { dateForSession, programmePosition } from '@/utils/date';
import { PROGRAMME_WEEKS } from './programme';

export type ProgrammeStatus = 'not-started' | 'active' | 'complete';

export function programmeStatus(profile: Profile, today: string): { status: ProgrammeStatus; week: number; weekday: number } {
  const { week, weekday } = programmePosition(profile.startDate, today);
  if (week < 1) return { status: 'not-started', week: 1, weekday };
  if (week > PROGRAMME_WEEKS) return { status: 'complete', week: PROGRAMME_WEEKS, weekday };
  return { status: 'active', week, weekday };
}

export type SessionStatus = 'completed' | 'today' | 'missed' | 'upcoming';

export function sessionDate(profile: Profile, week: number, s: ScheduledSession): string {
  return dateForSession(profile.startDate, week, s.weekday);
}

export function sessionStatus(
  profile: Profile,
  week: number,
  s: ScheduledSession,
  completions: Record<string, Completion>,
  today: string,
): SessionStatus {
  if (completions[s.session.id]) return 'completed';
  const date = sessionDate(profile, week, s);
  if (date === today) return 'today';
  return date < today ? 'missed' : 'upcoming';
}

export interface WeekStats {
  week: number;
  planned: number;
  completed: number;
  /** Sessions whose date is today or earlier. */
  due: number;
  /** Session load: sum of RPE × minutes for completed sessions. */
  load: number;
}

export function weekStats(
  profile: Profile,
  programme: Programme,
  completions: Record<string, Completion>,
  today: string,
): WeekStats[] {
  return programme.weeks.map((w) => {
    let completed = 0;
    let due = 0;
    let load = 0;
    for (const s of w.sessions) {
      const c = completions[s.session.id];
      if (c) {
        completed++;
        load += c.rpe * c.durationMin;
      }
      if (sessionDate(profile, w.week, s) <= today) due++;
    }
    return { week: w.week, planned: w.sessions.length, completed, due, load };
  });
}

export function overallAdherence(stats: WeekStats[]): { completed: number; due: number; pct: number | null } {
  const completed = stats.reduce((s, w) => s + w.completed, 0);
  const due = stats.reduce((s, w) => s + w.due, 0);
  return { completed, due, pct: due > 0 ? Math.round((Math.min(completed, due) / due) * 100) : null };
}

export interface Milestone {
  week: number;
  title: string;
  detail: string;
}

const MILESTONES: Milestone[] = [
  { week: 1, title: 'Baseline testing', detail: '1200 m time trial and 3RM testing day set your starting point.' },
  { week: 3, title: 'Optional strength check', detail: 'Record a strength baseline after two weeks of technique work.' },
  { week: 4, title: 'First unload week', detail: 'Lower volume so the Foundation work can sink in.' },
  { week: 8, title: 'End of block 2', detail: 'The hardest running week of the plan — protect sleep and recovery.' },
  { week: 9, title: 'Intensify phase begins', detail: 'Power, max speed and repeated efforts.' },
  { week: 12, title: 'Final reassessment', detail: 'Retest and compare with your own Week 1 results.' },
];

export function nextMilestone(currentWeek: number): Milestone | null {
  return MILESTONES.find((m) => m.week >= currentWeek) ?? null;
}

export function resultsForTest(results: TestResult[], testId: string): TestResult[] {
  return results.filter((r) => r.testId === testId).sort((a, b) => (a.date === b.date ? a.createdAt.localeCompare(b.createdAt) : a.date.localeCompare(b.date)));
}
