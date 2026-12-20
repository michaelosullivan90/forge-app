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
import type { ActiveWorkout, CheckIn, CheckInChoice, Completion, CustomSession, PlanChoice, Profile, Programme, RunRecord, TestResult } from '@/types';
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
  /** Puts a session (or rest) on a day; null puts the day back to the plan. */
  setDayChoice: (week: number, weekday: number, choice: PlanChoice | null) => void;
  /** Several day changes at once (e.g. swapping two days). */
  setDayChoices: (week: number, changes: Record<number, PlanChoice | null>) => void;
  resetWeek: (week: number) => void;
  /** Clears every day change (e.g. after switching weekly structure). */
  resetAllWeeks: () => void;
  saveCustomSession: (cs: CustomSession) => void;
  deleteCustomSession: (id: string) => void;
  /** Keeps a run tracked for part of a shared day until the rest of the session is saved (null clears it). */
  setPendingRun: (plannedId: string, run: RunRecord | null) => void;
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
        const loaded = { ...raw, profile: raw.profile ? normaliseProfile(raw.profile) : null, planEdits: raw.planEdits ?? {}, customSessions: raw.customSessions ?? [], pendingRuns: raw.pendingRuns ?? {} };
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
  const programme = useMemo(
    () => (data.profile ? buildProgramme(data.profile, { mas, maxes, planEdits: data.planEdits, customSessions: data.customSessions }) : null),
    [data.profile, mas, maxes, data.planEdits, data.customSessions],
  );

  const setDayChoices = (week: number, changes: Record<number, PlanChoice | null>) => {
    const all = { ...(dataRef.current.planEdits ?? {}) };
    const wk = { ...(all[String(week)] ?? {}) };
    for (const [day, choice] of Object.entries(changes)) {
      if (choice === null) delete wk[day];
      else wk[day] = choice;
    }
    if (Object.keys(wk).length) all[String(week)] = wk;
    else delete all[String(week)];
    update('planEdits', all);
  };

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
      // A run tracked earlier for this shared day is saved with it.
      const pending = dataRef.current.pendingRuns?.[completion.plannedSessionId];
      const withRun = pending && !completion.run ? { ...completion, run: pending } : completion;
      update('completions', { ...dataRef.current.completions, [completion.plannedSessionId]: withRun });
      if (pending) {
        const rest = { ...dataRef.current.pendingRuns };
        delete rest[completion.plannedSessionId];
        update('pendingRuns', rest);
      }
      update('activeWorkout', null);
      update('activeRun', null);
      return true;
    },
    addTestResult: (result) => update('testResults', [...dataRef.current.testResults, result]),
    deleteTestResult: (id) => update('testResults', dataRef.current.testResults.filter((r) => r.id !== id)),
    setActiveWorkout: (w) => update('activeWorkout', w),
    setActiveRun: (run) => update('activeRun', run),
    setDayChoices,
    setDayChoice: (week, weekday, choice) => setDayChoices(week, { [weekday]: choice }),
    resetWeek: (week) => {
      const all = { ...(dataRef.current.planEdits ?? {}) };
      delete all[String(week)];
      update('planEdits', all);
    },
    resetAllWeeks: () => update('planEdits', {}),
    saveCustomSession: (cs) => {
      const list = dataRef.current.customSessions ?? [];
      update('customSessions', list.some((c) => c.id === cs.id) ? list.map((c) => (c.id === cs.id ? cs : c)) : [...list, cs]);
    },
    deleteCustomSession: (id) => {
      update('customSessions', (dataRef.current.customSessions ?? []).filter((c) => c.id !== id));
      // Days that used it go back to the plan.
      const all: typeof dataRef.current.planEdits = {};
      for (const [wk, days] of Object.entries(dataRef.current.planEdits ?? {})) {
        const kept = Object.fromEntries(Object.entries(days).filter(([, c]) => !(c.kind === 'custom' && c.id === id)));
        if (Object.keys(kept).length) all[wk] = kept;
      }
      update('planEdits', all);
    },
    setPendingRun: (plannedId, run) => {
      const all = { ...(dataRef.current.pendingRuns ?? {}) };
      if (run) all[plannedId] = run;
      else delete all[plannedId];
      update('pendingRuns', all);
    },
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
