/**
 * Defaults for profile fields added after the first version, so profiles
 * saved by older builds keep working.
 */
import type { Profile } from '@/types';

export function normaliseProfile(p: Partial<Profile> & Pick<Profile, 'startDate'>): Profile {
  const profile = p as Profile;
  return {
    ...profile,
    runningBase: profile.runningBase ?? 'moderate',
    clubTrainingDays: profile.clubTrainingDays ?? [],
    preferredSessions: profile.preferredSessions ?? Math.min(4, profile.trainingDays?.length ?? 4),
    limitations: profile.limitations ?? [],
    limitationNotes: profile.limitationNotes ?? '',
    wants: profile.wants ?? [],
    maxSpeedMps: profile.maxSpeedMps ?? null,
    level: profile.level ?? 'standard',
    runningSessions: profile.runningSessions ?? 2,
  };
}
