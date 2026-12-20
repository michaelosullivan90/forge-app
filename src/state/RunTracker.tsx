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
import { INITIAL_PROGRESS, type SegmentProgress } from '@/engine/runPlan';
import { useStore } from './AppStore';

export type GpsAvailability = 'off' | 'requesting' | 'ready' | 'denied' | 'services-off' | 'error';

interface PersistedRun {
  sessionId: string;
  state: RunState;
  /** Session-aware progress (which rep, results so far). */
  progress?: SegmentProgress;
  /** False when the run is timed without GPS (treadmill / indoors). */
  gps?: boolean;
}

interface RunTrackerValue {
  sessionId: string | null;
  state: RunState;
  availability: GpsAvailability;
  errorMessage: string | null;
  now: number;
  /** Session-aware progress through the run's reps. */
  progress: SegmentProgress;
  setProgress: (p: SegmentProgress) => void;
  /** Whether this run uses GPS (false = clock only). */
  gps: boolean;
  /** Latest state without waiting for a re-render (for timers). */
  snapshot: () => { state: RunState; progress: SegmentProgress };
  /** Use this session's run without GPS (clock and reps only). */
  startClockOnly: (sessionId: string) => boolean;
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
    return s && p && s.status !== 'finished' ? { sessionId: p.sessionId, state: s, progress: p.progress ?? INITIAL_PROGRESS, gps: p.gps !== false } : null;
  })();

  const [sessionId, setSessionId] = useState<string | null>(restored?.sessionId ?? null);
  const [state, setState] = useState<RunState>(restored?.state ?? INITIAL_RUN);
  const [availability, setAvailability] = useState<GpsAvailability>('off');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const [progress, setProgressState] = useState<SegmentProgress>(restored?.progress ?? INITIAL_PROGRESS);
  const [gps, setGps] = useState(restored?.gps ?? true);
  const progressRef = useRef(progress);
  const gpsRef = useRef(gps);

  const subRef = useRef<Location.LocationSubscription | null>(null);
  const stateRef = useRef(state);
  const sessionRef = useRef(sessionId);
  const lastSaveRef = useRef(0);

  const persist = useCallback(
    (s: RunState, force = false) => {
      const t = Date.now();
      if (!force && t - lastSaveRef.current < SAVE_EVERY_MS) return;
      lastSaveRef.current = t;
      if (sessionRef.current && s.status !== 'idle' && s.status !== 'finished')
        setActiveRun({ sessionId: sessionRef.current, state: s, progress: progressRef.current, gps: gpsRef.current } satisfies PersistedRun);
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

  /** Browser GPS (website / home-screen app): high accuracy, fresh fixes only. */
  const startWebWatch = useCallback(
    () =>
      new Promise<boolean>((resolve) => {
        const geo = typeof navigator !== 'undefined' ? navigator.geolocation : undefined;
        if (!geo) {
          setErrorMessage('This browser can’t use location.');
          setAvailability('error');
          resolve(false);
          return;
        }
        let settled = false;
        const settle = (ok: boolean) => {
          if (!settled) {
            settled = true;
            resolve(ok);
          }
        };
        const id = geo.watchPosition(
          (pos) => {
            const point: GpsPoint = {
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
              speed: Number.isFinite(pos.coords.speed) ? pos.coords.speed : null,
              timestamp: Date.now(), // some phones stamp fixes oddly; arrival time is what the run uses
            };
            apply((st) => addPoint(st, point));
            setNow(Date.now());
            settle(true);
          },
          (err) => {
            if (err.code === 1) {
              geo.clearWatch(id);
              subRef.current = null;
              setAvailability('denied');
              settle(false);
            } else {
              // No fix yet (indoors, warming up): keep watching, the signal dot shows it.
              setErrorMessage(err.message || 'Waiting for GPS');
              settle(true);
            }
          },
          { enableHighAccuracy: true, maximumAge: 0 },
        );
        subRef.current = { remove: () => geo.clearWatch(id) };
        // The permission prompt can sit open; carry on once it's answered or after a short wait.
        setTimeout(() => settle(true), 8000);
      }),
    [apply],
  );

  const enable = useCallback(
    async (id: string): Promise<boolean> => {
      if (sessionRef.current && sessionRef.current !== id && stateRef.current.status !== 'idle' && stateRef.current.status !== 'finished') {
        setErrorMessage('Another run is still in progress. Finish or discard it first.');
        setAvailability('error');
        return false;
      }
      if (sessionRef.current !== id || stateRef.current.status === 'finished') {
        // A new run: start from a clean slate.
        stateRef.current = INITIAL_RUN;
        setState(INITIAL_RUN);
        progressRef.current = INITIAL_PROGRESS;
        setProgressState(INITIAL_PROGRESS);
      }
      sessionRef.current = id;
      setSessionId(id);
      gpsRef.current = true;
      setGps(true);
      if (subRef.current) {
        setAvailability('ready');
        return true;
      }
      setAvailability('requesting');
      setErrorMessage(null);
      try {
        if (Platform.OS === 'web') {
          // On a website, talk to the browser's GPS directly: the location library's
          // web version doesn't ask for high accuracy and can drop updates.
          const ok = await startWebWatch();
          if (ok) setAvailability('ready');
          return ok;
        }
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
    [apply, startWebWatch],
  );

  const resetRun = () => {
    stateRef.current = INITIAL_RUN;
    setState(INITIAL_RUN);
    progressRef.current = INITIAL_PROGRESS;
    setProgressState(INITIAL_PROGRESS);
  };

  const value: RunTrackerValue = {
    sessionId,
    state,
    availability,
    errorMessage,
    now,
    progress,
    gps,
    setProgress: (p) => {
      progressRef.current = p;
      setProgressState(p);
      persist(stateRef.current, true);
    },
    snapshot: () => ({ state: stateRef.current, progress: progressRef.current }),
    startClockOnly: (id) => {
      if (sessionRef.current && sessionRef.current !== id && stateRef.current.status !== 'idle' && stateRef.current.status !== 'finished') return false;
      stopWatching();
      if (sessionRef.current !== id || stateRef.current.status === 'finished') resetRun();
      sessionRef.current = id;
      setSessionId(id);
      gpsRef.current = false;
      setGps(false);
      setAvailability('off');
      return true;
    },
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
      resetRun();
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
