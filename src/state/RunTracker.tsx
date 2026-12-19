/**
 * Live GPS run tracking (device side).
 *
 * Lives at the app root so a run keeps tracking while the athlete moves
 * between screens. Uses foreground location only ("while using the app"):
 * FORGE keeps the screen awake during workouts, and if the phone is locked or
 * the app is backgrounded the OS stops delivering locations. That gap is
 * recorded as untracked time — distance is never invented (see engine/gps.ts).
 *
 * GPS is only switched on after the athlete chooses it, and it is switched
 * off as soon as the run is finished or discarded, to save battery.
 */
import * as Location from 'expo-location';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Linking, Platform } from 'react-native';

import {
  addPoint,
  finishRun,
  INITIAL_RUN,
  pauseRun,
  restoreRun,
  resumeRun,
  startRun,
  summarise,
  type GpsPoint,
  type RunState,
  type RunSummary,
} from '@/engine/gps';
import { useStore } from './AppStore';

export type GpsAvailability = 'off' | 'requesting' | 'ready' | 'denied' | 'services-off' | 'error';

interface PersistedRun {
  sessionId: string;
  state: RunState;
}

interface RunTrackerValue {
  sessionId: string | null;
  state: RunState;
  availability: GpsAvailability;
  errorMessage: string | null;
  now: number;
  /** Ask for permission and start listening for GPS fixes for this session. */
  enable: (sessionId: string) => Promise<boolean>;
  start: () => void;
  pause: () => void;
  resume: () => void;
  /** Finishes the run and returns its summary (idempotent). */
  finish: () => RunSummary | null;
  /** Stops GPS and throws the run away. */
  discard: () => void;
  openSettings: () => void;
}

const Ctx = createContext<RunTrackerValue | null>(null);
const SAVE_EVERY_MS = 5000;

export function RunTrackerProvider({ children }: { children: ReactNode }) {
  const { activeRun, setActiveRun } = useStore();
  const restored = (() => {
    const p = activeRun as PersistedRun | null;
    const s = p ? restoreRun(p.state) : null;
    return s && p && s.status !== 'finished' ? { sessionId: p.sessionId, state: s } : null;
  })();

  const [sessionId, setSessionId] = useState<string | null>(restored?.sessionId ?? null);
  const [state, setState] = useState<RunState>(restored?.state ?? INITIAL_RUN);
  const [availability, setAvailability] = useState<GpsAvailability>('off');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [now, setNow] = useState(0);

  const subRef = useRef<Location.LocationSubscription | null>(null);
  const stateRef = useRef(state);
  const sessionRef = useRef(sessionId);
  const lastSaveRef = useRef(0);

  const persist = useCallback(
    (s: RunState, force = false) => {
      const t = Date.now();
      if (!force && t - lastSaveRef.current < SAVE_EVERY_MS) return;
      lastSaveRef.current = t;
      if (sessionRef.current && s.status !== 'idle' && s.status !== 'finished') setActiveRun({ sessionId: sessionRef.current, state: s } satisfies PersistedRun);
    },
    [setActiveRun],
  );

  const apply = useCallback(
    (fn: (s: RunState) => RunState, force = false) => {
      const next = fn(stateRef.current);
      stateRef.current = next;
      setState(next);
      persist(next, force);
      return next;
    },
    [persist],
  );

  const stopWatching = useCallback(() => {
    subRef.current?.remove();
    subRef.current = null;
  }, []);

  useEffect(() => () => stopWatching(), [stopWatching]);

  // Display clock while a run is in progress; refresh immediately on returning to the app.
  useEffect(() => {
    if (state.status !== 'running' && state.status !== 'paused') return;
    const iv = setInterval(() => setNow(Date.now()), 1000);
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') setNow(Date.now());
      else persist(stateRef.current, true); // save before the OS may suspend us
    });
    return () => {
      clearInterval(iv);
      sub.remove();
    };
  }, [state.status, persist]);

  const enable = useCallback(
    async (id: string): Promise<boolean> => {
      if (sessionRef.current && sessionRef.current !== id && stateRef.current.status !== 'idle' && stateRef.current.status !== 'finished') {
        setErrorMessage('Another run is still in progress. Finish or discard it first.');
        setAvailability('error');
        return false;
      }
      sessionRef.current = id;
      setSessionId(id);
      if (subRef.current) {
        setAvailability('ready');
        return true;
      }
      setAvailability('requesting');
      setErrorMessage(null);
      try {
        const services = await Location.hasServicesEnabledAsync();
        if (!services) {
          setAvailability('services-off');
          return false;
        }
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status !== 'granted') {
          setAvailability('denied');
          return false;
        }
        subRef.current = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 0 },
          (loc) => {
            const point: GpsPoint = {
              latitude: loc.coords.latitude,
              longitude: loc.coords.longitude,
              accuracy: loc.coords.accuracy ?? null,
              speed: loc.coords.speed ?? null,
              timestamp: loc.timestamp,
            };
            apply((s) => addPoint(s, point));
            setNow(Date.now());
          },
          (reason) => {
            setErrorMessage(typeof reason === 'string' ? reason : 'Location error');
          },
        );
        setAvailability('ready');
        return true;
      } catch (e) {
        setErrorMessage(e instanceof Error ? e.message : 'Location is not available on this device.');
        setAvailability('error');
        return false;
      }
    },
    [apply],
  );

  const value: RunTrackerValue = {
    sessionId,
    state,
    availability,
    errorMessage,
    now,
    enable,
    start: () => {
      const t = Date.now();
      setNow(t);
      apply((s) => startRun(s, t), true);
    },
    pause: () => {
      const t = Date.now();
      setNow(t);
      apply((s) => pauseRun(s, t), true);
    },
    resume: () => {
      const t = Date.now();
      setNow(t);
      apply((s) => resumeRun(s, t), true);
    },
    finish: () => {
      if (stateRef.current.status === 'idle') {
        stopWatching();
        setAvailability('off');
        return null;
      }
      const end = Date.now();
      const done = apply((s) => finishRun(s, end), true);
      stopWatching();
      setAvailability('off');
      setActiveRun(null);
      return summarise(done, end);
    },
    discard: () => {
      stopWatching();
      stateRef.current = INITIAL_RUN;
      setState(INITIAL_RUN);
      sessionRef.current = null;
      setSessionId(null);
      setAvailability('off');
      setActiveRun(null);
    },
    openSettings: () => {
      if (Platform.OS !== 'web') Linking.openSettings().catch(() => undefined);
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useRunTracker(): RunTrackerValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useRunTracker must be used inside RunTrackerProvider');
  return v;
}
