/** Shared profile fixture for engine tests. */
import { GYM_ACCESS_EQUIPMENT } from './pathway';
import type { Profile } from '@/types';

export const baseProfile: Profile = {
  name: 'Test',
  sport: 'football',
  position: 'half-back-line',
  experience: 'intermediate',
  fitnessLevel: 'solid',
  goal: 'all-round',
  pathway: 'club',
  gymAccess: 'full-gym',
  equipment: GYM_ACCESS_EQUIPMENT['full-gym'],
  trainingDays: [0, 1, 3, 5, 6],
  limitations: [],
  limitationNotes: '',
  startDate: '2026-01-05',
  createdAt: '2026-01-01T00:00:00.000Z',
  runningBase: 'moderate',
  clubTrainingDays: [],
  preferredSessions: 4,
  wants: [],
  maxSpeedMps: null,
};
