import type { SlotKey } from '@/types';

/** Short names for each weekly session type. */
export const SLOT_SUMMARY: Record<SlotKey, string> = {
  'speed-lower': 'Speed + leg strength',
  conditioning: 'Conditioning',
  'aerobic-upper': 'Aerobic run + upper body',
  'strength-power': 'Strength & power',
  'aerobic-easy': 'Easy run',
  recovery: 'Recovery',
};
