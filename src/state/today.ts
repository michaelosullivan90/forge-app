/**
 * Works out what the athlete should do today: the planned session, the
 * check-in result, and the session they chose to do (planned or adjusted).
 */
import { findScheduled } from '@/engine/programme';
import { programmeStatus, type ProgrammeStatus } from '@/engine/progress';
import type { CheckIn, Profile, Programme, ScheduledSession, Weekday } from '@/types';

export interface TodayPlan {
  status: ProgrammeStatus;
  week: number;
  weekday: Weekday;
  planned: ScheduledSession | null;
  checkIn: CheckIn | null;
  /** The session id the athlete will actually do today, or null for rest. */
  effectiveSessionId: string | null;
  isAdjusted: boolean;
}

export function resolveToday(profile: Profile, programme: Programme, checkIns: Record<string, CheckIn>, today: string): TodayPlan {
  const { status, week, weekday } = programmeStatus(profile, today);
  const planned = status === 'active' ? findScheduled(programme, week, weekday as Weekday) : null;
  const checkIn = checkIns[today] ?? null;
  let effective: string | null = planned?.session.id ?? null;

  if (planned && checkIn) {
    const rec = checkIn.recommendation;
    if (rec.level === 'stop' || checkIn.choice === 'rest') effective = null;
    else if (checkIn.choice === 'recommended') {
      if (rec.alternative === 'reduced') effective = `${planned.session.id}--reduced`;
      else if (rec.alternative === 'recovery') effective = `${planned.session.id}--recovery`;
      else if (rec.alternative === 'rest') effective = null;
    }
  }

  return {
    status,
    week,
    weekday: weekday as Weekday,
    planned,
    checkIn,
    effectiveSessionId: effective,
    isAdjusted: planned !== null && effective !== planned.session.id,
  };
}
