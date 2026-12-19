/**
 * App-wide state: loads saved data on launch, exposes it to every screen,
 * and writes each change back to the device.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { buildProgramme } from '@/engine/programme';
import { latestLiftMaxes, latestMas } from '@/engine/targets';
import { normaliseProfile } from '@/state/profileDefaults';
import { clearAll, EMPTY_STATE, loadState, saveKey, type PersistedState, type StorageKey } from '@/storage/storage';
import type { ActiveWorkout, CheckIn, CheckInChoice, Completion, Profile, Programme, TestResult } from '@/types';
import { todayISO } from '@/utils/date';

type Status = 'loading' | 'ready' | 'error';

interface Store extends PersistedState {
  status: Status;
  error: string | null;
  today: string;
  programme: Programme | null;
  retry: () => void;
  saveProfile: (profile: Profile) => void;
  saveCheckIn: (checkIn: CheckIn) => void;
  setCheckInChoice: (date: string, choice: CheckInChoice) => void;
  /** Returns false if this planned session was already completed (prevents duplicates). */
  completeSession: (completion: Completion) => boolean;
  addTestResult: (result: TestResult) => void;
  deleteTestResult: (id: string) => void;
  setActiveWorkout: (w: ActiveWorkout | null) => void;
  /** Persist the GPS run in progress (null clears it). */
  setActiveRun: (run: unknown | null) => void;
  resetAll: () => Promise<void>;
}

const StoreContext = createContext<Store | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<PersistedState>(EMPTY_STATE);
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState<string | null>(null);
  const [today, setToday] = useState(todayISO());
  // Mirror of the latest data so actions can check for duplicates synchronously.
  const dataRef = useRef<PersistedState>(EMPTY_STATE);

  const fetchState = useCallback(() => {
    loadState()
      .then((raw) => {
        const loaded = { ...raw, profile: raw.profile ? normaliseProfile(raw.profile) : null };
        dataRef.current = loaded;
        setData(loaded);
        setStatus('ready');
      })
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : 'Could not read saved data.');
        setStatus('error');
      });
  }, []);

  useEffect(() => {
    fetchState();
  }, [fetchState]);

  const retry = () => {
    setStatus('loading');
    setError(null);
    fetchState();
  };

  // Keep "today" correct if the app stays open overnight or returns from the background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setToday(todayISO());
    });
    const interval = setInterval(() => setToday(todayISO()), 60_000);
    return () => {
      sub.remove();
      clearInterval(interval);
    };
  }, []);

  const update = useCallback(<K extends StorageKey>(key: K, value: PersistedState[K]) => {
    dataRef.current = { ...dataRef.current, [key]: value };
    setData(dataRef.current);
    saveKey(key, value).catch(() => setError('Saving failed. Your latest change may not be stored.'));
  }, []);

  // Personal running distances come from the latest valid 1200 m time trial.
  const mas = useMemo(() => latestMas(data.testResults), [data.testResults]);
  // Suggested gym loads come from the latest tested 3RMs.
  const maxes = useMemo(() => latestLiftMaxes(data.testResults), [data.testResults]);
  const programme = useMemo(() => (data.profile ? buildProgramme(data.profile, { mas, maxes }) : null), [data.profile, mas, maxes]);

  const store: Store = {
    ...data,
    status,
    error,
    today,
    programme,
    retry,
    saveProfile: (profile) => update('profile', profile),
    saveCheckIn: (checkIn) => update('checkIns', { ...dataRef.current.checkIns, [checkIn.date]: checkIn }),
    setCheckInChoice: (date, choice) => {
      const existing = dataRef.current.checkIns[date];
      if (existing) update('checkIns', { ...dataRef.current.checkIns, [date]: { ...existing, choice } });
    },
    completeSession: (completion) => {
      if (dataRef.current.completions[completion.plannedSessionId]) return false;
      update('completions', { ...dataRef.current.completions, [completion.plannedSessionId]: completion });
      update('activeWorkout', null);
      update('activeRun', null);
      return true;
    },
    addTestResult: (result) => update('testResults', [...dataRef.current.testResults, result]),
    deleteTestResult: (id) => update('testResults', dataRef.current.testResults.filter((r) => r.id !== id)),
    setActiveWorkout: (w) => update('activeWorkout', w),
    setActiveRun: (run) => update('activeRun', run),
    resetAll: async () => {
      await clearAll();
      dataRef.current = EMPTY_STATE;
      setData(EMPTY_STATE);
    },
  };

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const s = useContext(StoreContext);
  if (!s) throw new Error('useStore must be used inside AppStoreProvider');
  return s;
}

export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
