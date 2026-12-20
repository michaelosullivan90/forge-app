/**
 * GPS run tracking engine (pure functions — no device APIs here).
 *
 * Internally:  distance in metres, time in milliseconds, pace in SECONDS PER KM.
 * Displayed:   pace as "M:SS /km", distance in km. Speeds in m/s are never shown.
 *
 * Filtering (provisional, tunable in GPS_RULES):
 *  - points with poor horizontal accuracy are rejected;
 *  - out-of-order / duplicate timestamps are rejected;
 *  - implausible jumps (faster than a sprinting human) are rejected;
 *  - small movements within GPS noise are not counted, so standing still does
 *    not create distance ("drift"); the anchor is kept, so genuine slow
 *    movement still accumulates once it exceeds the noise threshold;
 *  - after a long gap with no fixes (backgrounded app, locked phone, signal
 *    loss) distance is NOT invented: tracking re-anchors and the gap time is
 *    recorded as untracked and excluded from average pace.
 */

export interface GpsPoint {
  latitude: number;
  longitude: number;
  /** Horizontal accuracy radius in metres (null = unknown). */
  accuracy: number | null;
  /** Device-reported speed in m/s (null = unknown). Used only to detect standing still. */
  speed: number | null;
  timestamp: number;
}

export const GPS_RULES = {
  /** Reject fixes less accurate than this (metres). */
  maxAccuracyM: 25,
  /** Reject movement faster than this (m/s ≈ 39.6 km/h, above elite sprint speed). */
  maxSpeedMps: 11,
  /** Minimum movement before distance is counted (metres). */
  minMoveM: 4,
  /** Fraction of the combined accuracy treated as noise. */
  noiseFactor: 0.5,
  /** Device speed below this (m/s) with small movement counts as standing still. */
  stationarySpeedMps: 0.5,
  /** A gap longer than this between fixes is not bridged with distance. */
  maxGapMs: 15_000,
  /** Rolling ("current") pace window. */
  rollingWindowMs: 30_000,
  /** Minimum distance in the window before showing a current pace. */
  rollingMinDistanceM: 20,
  /** Minimum distance before showing an average pace. */
  averageMinDistanceM: 50,
  /** No accepted movement for this long → current pace shows as stopped. */
  stoppedAfterMs: 10_000,
  /** No fix at all for this long → signal lost. */
  signalLostMs: 10_000,
} as const;

export type RunStatus = 'idle' | 'running' | 'paused' | 'finished';

export interface Sample {
  t: number;
  d: number;
}

export interface Split {
  km: number;
  /** Seconds taken for this kilometre. */
  sec: number;
}

export interface RunState {
  status: RunStatus;
  distanceM: number;
  startedAt: number | null;
  /** Active time banked from completed running segments. */
  activeMsBanked: number;
  /** Start of the current running segment. */
  segmentStart: number | null;
  /** Time while running that had no usable GPS (gaps). */
  untrackedMs: number;
  /** Last accepted fix used as the distance anchor. */
  anchor: GpsPoint | null;
  lastFixAt: number | null;
  lastAccuracy: number | null;
  lastMoveAt: number | null;
  /** Recent (t, cumulative distance) samples for rolling pace. */
  samples: Sample[];
  splits: Split[];
  /** Active-time (ms) at the last completed kilometre. */
  lastSplitActiveMs: number;
  acceptedPoints: number;
  rejectedPoints: number;
  finishedAt: number | null;
  /** Fastest speed held over a few seconds (m/s, internal — shown as km/h). */
  maxSpeedMps: number;
  /** Route as [latitude, longitude] pairs (thinned), for the route trace. */
  path: [number, number][];
}

export const INITIAL_RUN: RunState = {
  status: 'idle',
  distanceM: 0,
  startedAt: null,
  activeMsBanked: 0,
  segmentStart: null,
  untrackedMs: 0,
  anchor: null,
  lastFixAt: null,
  lastAccuracy: null,
  lastMoveAt: null,
  samples: [],
  splits: [],
  lastSplitActiveMs: 0,
  acceptedPoints: 0,
  rejectedPoints: 0,
  finishedAt: null,
  maxSpeedMps: 0,
  path: [],
};

/** Speed rules (provisional). Speeds are shown in km/h, pace in min/km — never m/s. */
export const SPEED_RULES = {
  /** Window for live speed and max speed. Short enough to see a sprint, long enough to smooth GPS jitter. */
  windowMs: 4000,
  /** Minimum time span in the window before a speed is trusted. */
  minSpanMs: 2500,
  /** New route point only after this much movement (keeps the stored route small). */
  pathStepM: 5,
  maxPathPoints: 5000,
} as const;

// ---------- Maths & formatting ----------

const R = 6_371_000;
const rad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in metres. */
export function haversineM(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }): number {
  const dLat = rad(b.latitude - a.latitude);
  const dLon = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Seconds per km from distance (m) and time (s). Null when not meaningful. */
export function paceSecPerKm(distanceM: number, seconds: number): number | null {
  if (!(distanceM > 0) || !(seconds > 0)) return null;
  const pace = (seconds / distanceM) * 1000;
  return Number.isFinite(pace) ? pace : null;
}

export function paceFromSpeed(metresPerSecond: number): number | null {
  return metresPerSecond > 0 ? 1000 / metresPerSecond : null;
}

/** "4:32 /km". Paces slower than 59:59/km or invalid show as "--:-- /km". */
export function formatPace(secPerKm: number | null, withUnit = true): string {
  const unit = withUnit ? ' /km' : '';
  if (secPerKm === null || !Number.isFinite(secPerKm) || secPerKm <= 0 || secPerKm >= 3600) return `--:--${unit}`;
  let total = Math.round(secPerKm);
  const m = Math.floor(total / 60);
  total -= m * 60;
  return `${m}:${String(total).padStart(2, '0')}${unit}`;
}

/** "3.42 km" (2 decimals under 10 km). */
export function formatKm(distanceM: number): string {
  const km = Math.max(0, distanceM) / 1000;
  return `${km < 10 ? km.toFixed(2) : km.toFixed(1)} km`;
}

/** "1:05:09" or "25:09". */
export function formatElapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}

export interface PaceRange {
  /** Faster bound (fewer seconds per km). */
  fastSecPerKm: number;
  slowSecPerKm: number;
}

export type PaceComparison = 'faster' | 'within' | 'slower';

export function comparePace(pace: number | null, range: PaceRange | undefined): PaceComparison | null {
  if (pace === null || !range) return null;
  if (pace < range.fastSecPerKm) return 'faster';
  if (pace > range.slowSecPerKm) return 'slower';
  return 'within';
}

export function formatPaceRange(r: PaceRange): string {
  return `${formatPace(r.fastSecPerKm, false)}–${formatPace(r.slowSecPerKm, true)}`;
}

// ---------- State transitions ----------

export function activeMs(s: RunState, now: number): number {
  return s.activeMsBanked + (s.status === 'running' && s.segmentStart !== null ? Math.max(0, now - s.segmentStart) : 0);
}

export function startRun(s: RunState, now: number): RunState {
  if (s.status !== 'idle') return s;
  return { ...INITIAL_RUN, status: 'running', startedAt: now, segmentStart: now };
}

/** Time since the last usable fix (or segment start) longer than the gap limit is untracked. */
function tailGapMs(s: RunState, now: number): number {
  const ref = s.anchor?.timestamp ?? s.segmentStart;
  if (ref === null) return 0;
  const tail = now - ref;
  return tail > GPS_RULES.maxGapMs ? tail : 0;
}

export function pauseRun(s: RunState, now: number): RunState {
  if (s.status !== 'running') return s;
  return {
    ...s,
    status: 'paused',
    activeMsBanked: activeMs(s, now),
    untrackedMs: s.untrackedMs + tailGapMs(s, now),
    segmentStart: null,
    anchor: null,
    samples: [],
  };
}

export function resumeRun(s: RunState, now: number): RunState {
  if (s.status !== 'paused') return s;
  // Re-anchor on the next fix: no distance is counted across a pause.
  return { ...s, status: 'running', segmentStart: now, anchor: null, samples: [], lastMoveAt: null };
}

export function finishRun(s: RunState, now: number): RunState {
  if (s.status === 'finished' || s.status === 'idle') return s;
  const tail = s.status === 'running' ? tailGapMs(s, now) : 0;
  return { ...s, status: 'finished', activeMsBanked: activeMs(s, now), untrackedMs: s.untrackedMs + tail, segmentStart: null, anchor: null, finishedAt: now };
}

function noiseThreshold(a: GpsPoint, b: GpsPoint): number {
  const acc = ((a.accuracy ?? GPS_RULES.maxAccuracyM) + (b.accuracy ?? GPS_RULES.maxAccuracyM)) / 2;
  return Math.max(GPS_RULES.minMoveM, acc * GPS_RULES.noiseFactor);
}

/** Feeds one GPS fix into the run. Pure: returns the next state. */
export function addPoint(s: RunState, p: GpsPoint): RunState {
  const valid =
    Number.isFinite(p.latitude) && Number.isFinite(p.longitude) && Math.abs(p.latitude) <= 90 && Math.abs(p.longitude) <= 180 && Number.isFinite(p.timestamp);
  if (!valid) return { ...s, rejectedPoints: s.rejectedPoints + 1 };

  const withFix = { ...s, lastFixAt: p.timestamp, lastAccuracy: p.accuracy };
  if (s.status !== 'running') return withFix; // keep signal status fresh, never count distance
  if (p.accuracy !== null && p.accuracy > GPS_RULES.maxAccuracyM) return { ...withFix, rejectedPoints: s.rejectedPoints + 1 };
  if (s.segmentStart !== null && p.timestamp < s.segmentStart - 2000) return { ...withFix, rejectedPoints: s.rejectedPoints + 1 }; // stale cached fix

  const a = s.anchor;
  if (!a) {
    // First fix of a segment. A long wait for a fix counts as untracked time.
    const wait = s.segmentStart !== null ? p.timestamp - s.segmentStart : 0;
    return {
      ...withFix,
      anchor: p,
      untrackedMs: s.untrackedMs + (wait > GPS_RULES.maxGapMs ? wait : 0),
      acceptedPoints: s.acceptedPoints + 1,
      samples: [{ t: p.timestamp, d: s.distanceM }],
      path: s.path.length < SPEED_RULES.maxPathPoints ? [...s.path, [p.latitude, p.longitude]] : s.path,
    };
  }
  const dtMs = p.timestamp - a.timestamp;
  if (dtMs <= 0) return { ...withFix, rejectedPoints: s.rejectedPoints + 1 };

  if (dtMs > GPS_RULES.maxGapMs) {
    // Gap (background, lock, signal loss): don't bridge with distance.
    return {
      ...withFix,
      anchor: p,
      untrackedMs: s.untrackedMs + dtMs,
      samples: [{ t: p.timestamp, d: s.distanceM }],
      acceptedPoints: s.acceptedPoints + 1,
    };
  }

  const d = haversineM(a, p);
  if (d / (dtMs / 1000) > GPS_RULES.maxSpeedMps) return { ...withFix, rejectedPoints: s.rejectedPoints + 1 };

  const threshold = noiseThreshold(a, p);
  const deviceStill = p.speed !== null && p.speed >= 0 && p.speed < GPS_RULES.stationarySpeedMps;
  if (d < threshold || (deviceStill && d < threshold * 2)) {
    // Within noise: keep the old anchor so real slow movement still accumulates.
    return withFix;
  }

  const distanceM = s.distanceM + d;
  const samples = [...s.samples, { t: p.timestamp, d: distanceM }].filter((x) => p.timestamp - x.t <= GPS_RULES.rollingWindowMs * 2);

  // Kilometre splits on active (tracked) time.
  const splits = [...s.splits];
  let lastSplitActiveMs = s.lastSplitActiveMs;
  const nowActive = activeMs(s, p.timestamp) - s.untrackedMs;
  while (Math.floor(distanceM / 1000) > splits.length) {
    const km = splits.length + 1;
    // Interpolate the moment the km boundary was crossed within this segment.
    const frac = (km * 1000 - s.distanceM) / d;
    const prevActive = activeMs(s, a.timestamp) - s.untrackedMs;
    const crossActive = prevActive + Math.min(1, Math.max(0, frac)) * (nowActive - prevActive);
    splits.push({ km, sec: Math.round((crossActive - lastSplitActiveMs) / 1000) });
    lastSplitActiveMs = crossActive;
  }

  // Speed over the last few seconds (for max speed), from the same samples as pace.
  const back = samples.find((x) => p.timestamp - x.t <= SPEED_RULES.windowMs) ?? samples[0];
  const span = p.timestamp - back.t;
  const windowSpeed = span >= SPEED_RULES.minSpanMs ? (distanceM - back.d) / (span / 1000) : 0;
  const maxSpeedMps = Math.min(GPS_RULES.maxSpeedMps, Math.max(s.maxSpeedMps, windowSpeed));

  const lastPath = s.path[s.path.length - 1];
  const path =
    !lastPath || (s.path.length < SPEED_RULES.maxPathPoints && haversineM({ latitude: lastPath[0], longitude: lastPath[1] }, p) >= SPEED_RULES.pathStepM)
      ? [...s.path, [p.latitude, p.longitude] as [number, number]]
      : s.path;

  return { ...withFix, anchor: p, distanceM, samples, splits, lastSplitActiveMs, lastMoveAt: p.timestamp, acceptedPoints: s.acceptedPoints + 1, maxSpeedMps, path };
}

// ---------- Derived values ----------

export type SignalState = 'searching' | 'good' | 'weak' | 'lost';

export function signalState(s: RunState, now: number): SignalState {
  if (s.lastFixAt === null) return 'searching';
  if (now - s.lastFixAt > GPS_RULES.signalLostMs) return 'lost';
  if (s.lastAccuracy !== null && s.lastAccuracy > GPS_RULES.maxAccuracyM) return 'weak';
  return 'good';
}

/** Rolling pace over the last ~30 s (seconds per km), or null if not meaningful. */
export function currentPace(s: RunState, now: number): number | null {
  if (s.status !== 'running' || s.samples.length < 2) return null;
  if (s.lastMoveAt === null || now - s.lastMoveAt > GPS_RULES.stoppedAfterMs) return null;
  const last = s.samples[s.samples.length - 1];
  const first = s.samples.find((x) => last.t - x.t <= GPS_RULES.rollingWindowMs) ?? s.samples[0];
  const dist = last.d - first.d;
  if (dist < GPS_RULES.rollingMinDistanceM) return null;
  return paceSecPerKm(dist, (last.t - first.t) / 1000);
}

/** Live speed over the last few seconds (m/s, internal). Null when standing still or not measurable. */
export function currentSpeedMps(s: RunState, now: number): number | null {
  if (s.status !== 'running' || s.samples.length < 2) return null;
  if (s.lastMoveAt === null || now - s.lastMoveAt > 3000) return null;
  const last = s.samples[s.samples.length - 1];
  const first = s.samples.find((x) => last.t - x.t <= SPEED_RULES.windowMs) ?? s.samples[0];
  const span = last.t - first.t;
  if (span < SPEED_RULES.minSpanMs / 2) return null;
  return (last.d - first.d) / (span / 1000);
}

/** "18.4" (km/h, one decimal). Speeds are never shown in m/s. */
export function formatKmh(mps: number | null): string {
  if (mps === null || !Number.isFinite(mps) || mps <= 0) return '--';
  return (mps * 3.6).toFixed(1);
}

/**
 * The moment (device clock, ms) the run passed `distanceM`, interpolated
 * between the two GPS samples either side of it. Null if it is not in the
 * recent samples (e.g. it happened before a gap).
 */
export function timeAtDistance(s: RunState, distanceM: number): number | null {
  for (let i = 1; i < s.samples.length; i++) {
    const a = s.samples[i - 1];
    const b = s.samples[i];
    if (a.d < distanceM && b.d >= distanceM) return a.t + ((distanceM - a.d) / (b.d - a.d)) * (b.t - a.t);
  }
  return null;
}

/** Tracked time = active time minus untracked gaps. */
export function trackedMs(s: RunState, now: number): number {
  return Math.max(0, activeMs(s, now) - s.untrackedMs);
}

export function averagePace(s: RunState, now: number): number | null {
  if (s.distanceM < GPS_RULES.averageMinDistanceM) return null;
  return paceSecPerKm(s.distanceM, trackedMs(s, now) / 1000);
}

export interface RunSummary {
  source: 'gps';
  distanceM: number;
  /** Total active (non-paused) time. */
  activeSec: number;
  /** Active time with usable GPS (used for average pace). */
  trackedSec: number;
  untrackedSec: number;
  avgPaceSecPerKm: number | null;
  splits: Split[];
  acceptedPoints: number;
  rejectedPoints: number;
  /** m/s internally; shown as km/h. */
  maxSpeedMps?: number;
  /** Thinned route for the trace (≤ 400 points). */
  path?: [number, number][];
}

/** Keeps at most `max` evenly spaced points (always the first and last). */
export function thinPath(path: [number, number][], max = 400): [number, number][] {
  if (path.length <= max) return path;
  const step = (path.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => path[Math.round(i * step)]);
}

export function summarise(s: RunState, now: number): RunSummary {
  const end = s.finishedAt ?? now;
  return {
    source: 'gps',
    distanceM: Math.round(s.distanceM),
    activeSec: Math.round(activeMs(s, end) / 1000),
    trackedSec: Math.round(trackedMs(s, end) / 1000),
    untrackedSec: Math.round(s.untrackedMs / 1000),
    avgPaceSecPerKm: averagePace(s, end),
    splits: s.splits,
    acceptedPoints: s.acceptedPoints,
    rejectedPoints: s.rejectedPoints,
    maxSpeedMps: s.maxSpeedMps > 0 ? Math.round(s.maxSpeedMps * 100) / 100 : undefined,
    path: s.path.length > 1 ? thinPath(s.path) : undefined,
  };
}

/** Validates persisted run state; returns null if missing or corrupted. */
export function restoreRun(raw: unknown): RunState | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<RunState>;
  const statuses: RunStatus[] = ['idle', 'running', 'paused', 'finished'];
  if (!r.status || !statuses.includes(r.status)) return null;
  if (typeof r.distanceM !== 'number' || !Number.isFinite(r.distanceM) || r.distanceM < 0) return null;
  if (typeof r.activeMsBanked !== 'number' || !Number.isFinite(r.activeMsBanked)) return null;
  return {
    ...INITIAL_RUN,
    ...r,
    samples: Array.isArray(r.samples) ? r.samples : [],
    splits: Array.isArray(r.splits) ? r.splits : [],
    path: Array.isArray(r.path) ? r.path : [],
    maxSpeedMps: typeof r.maxSpeedMps === 'number' && Number.isFinite(r.maxSpeedMps) ? r.maxSpeedMps : 0,
    // Never trust an old anchor: the next fix re-anchors, and the gap is recorded as untracked.
    anchor: r.anchor ?? null,
  } as RunState;
}
