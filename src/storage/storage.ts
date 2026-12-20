/**
 * Local persistence.
 *
 * Everything is stored on the device with AsyncStorage (works offline, no
 * account needed). Keys are versioned so the data shape can change later
 * without breaking old installs. This module is the only place that talks to
 * storage — swapping in cloud sync later only means changing this file.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ActiveWorkout, CheckIn, Completion, CustomSession, PlanEdits, Profile, RunRecord, TestResult } from '@/types';

const PREFIX = 'forge:v1:';

export interface PersistedState {
  profile: Profile | null;
  completions: Record<string, Completion>;
  checkIns: Record<string, CheckIn>;
  testResults: TestResult[];
  activeWorkout: ActiveWorkout | null;
  /** GPS run in progress (survives app restarts). Validated with restoreRun on load. */
  activeRun: unknown | null;
  /** The player's changes to the weekly planner. */
  planEdits: PlanEdits;
  /** Sessions the player built themselves. */
  customSessions: CustomSession[];
  /** Runs tracked for part of a shared day, waiting for the rest of the session (planned id → run). */
  pendingRuns: Record<string, RunRecord>;
}

export type StorageKey = keyof PersistedState;

export const EMPTY_STATE: PersistedState = {
  profile: null,
  completions: {},
  checkIns: {},
  testResults: [],
  activeWorkout: null,
  activeRun: null,
  planEdits: {},
  customSessions: [],
  pendingRuns: {},
};

const KEYS: StorageKey[] = ['profile', 'completions', 'checkIns', 'testResults', 'activeWorkout', 'activeRun', 'planEdits', 'customSessions', 'pendingRuns'];

export async function loadState(): Promise<PersistedState> {
  const entries = await AsyncStorage.multiGet(KEYS.map((k) => PREFIX + k));
  const state: PersistedState = { ...EMPTY_STATE };
  for (const [fullKey, raw] of entries) {
    if (raw == null) continue;
    const key = fullKey.slice(PREFIX.length) as StorageKey;
    try {
      (state as unknown as Record<string, unknown>)[key] = JSON.parse(raw);
    } catch {
      // A corrupted value is ignored rather than crashing the app.
    }
  }
  return state;
}

export async function saveKey<K extends StorageKey>(key: K, value: PersistedState[K]): Promise<void> {
  if (value === null) await AsyncStorage.removeItem(PREFIX + key);
  else await AsyncStorage.setItem(PREFIX + key, JSON.stringify(value));
}

export async function clearAll(): Promise<void> {
  await AsyncStorage.multiRemove(KEYS.map((k) => PREFIX + k));
}
