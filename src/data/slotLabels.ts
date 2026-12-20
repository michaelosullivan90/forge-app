import type { Intensity, SlotKey } from '@/types';

/** Short names for each weekly session type. */
export const SLOT_SUMMARY: Record<SlotKey, string> = {
  speed: 'Speed',
  speed2: 'Second speed day',
  strength: 'Strength & power',
  upper: 'Upper body',
  interval: 'Interval running',
  tempo: 'Extensive tempo',
  aerobic: 'Aerobic capacity',
  plyo: 'Plyometrics',
  hips: 'Hip mobility',
  hips2: 'Hip mobility',
  'mas-test': '1200 m test',
  recovery: 'Recovery',
  custom: 'Your own session',
  bike: 'Off-feet bike conditioning',
};

/**
 * Load category used by the scheduler to keep demanding days apart.
 * Speed, heavy lower-body strength, plyometrics, interval running and tests are demanding.
 */
export const SLOT_LOAD: Record<SlotKey, Intensity> = {
  speed: 'high',
  speed2: 'high',
  strength: 'high',
  plyo: 'moderate',
  interval: 'high',
  'mas-test': 'high',
  aerobic: 'moderate',
  upper: 'moderate',
  tempo: 'low',
  hips: 'low',
  hips2: 'low',
  recovery: 'low',
  custom: 'moderate',
  bike: 'moderate',
};
