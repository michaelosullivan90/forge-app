import { describe, expect, test } from '@jest/globals';
import {
  addPoint,
  averagePace,
  comparePace,
  currentPace,
  finishRun,
  formatElapsed,
  formatKm,
  formatPace,
  GPS_RULES,
  haversineM,
  INITIAL_RUN,
  pauseRun,
  paceFromSpeed,
  paceSecPerKm,
  restoreRun,
  resumeRun,
  signalState,
  startRun,
  summarise,
  trackedMs,
  type GpsPoint,
  type RunState,
} from '../gps';
import { formatMas, paceRangeFromMas } from '../targets';

// ~0.000009 degrees latitude ≈ 1 metre.
const LAT0 = 53.35;
const LON0 = -6.26;
const M_PER_DEG_LAT = 111_195;
const T0 = 1_700_000_000_000;

/** A point `metres` north of the start, at time t (ms after T0). */
const pt = (metres: number, tMs: number, accuracy: number | null = 5, speed: number | null = null): GpsPoint => ({
  latitude: LAT0 + metres / M_PER_DEG_LAT,
  longitude: LON0,
  accuracy,
  speed,
  timestamp: T0 + tMs,
});

/** Runs straight north at `mps` for `seconds`, one fix per second, starting at `fromM`/`fromT`. */
function runFor(s: RunState, mps: number, seconds: number, fromM = 0, fromT = 0): RunState {
  let state = s;
  for (let i = 0; i <= seconds; i++) state = addPoint(state, pt(fromM + mps * i, fromT + i * 1000, 5, mps));
  return state;
}

describe('pace conversion and formatting', () => {
  test('seconds per km from distance and time', () => {
    expect(paceSecPerKm(1000, 272)).toBe(272);
    expect(paceSecPerKm(500, 150)).toBe(300);
    expect(paceSecPerKm(0, 100)).toBeNull();
    expect(paceSecPerKm(100, 0)).toBeNull();
  });

  test('pace from speed (internal only)', () => {
    expect(paceFromSpeed(4)).toBe(250);
    expect(paceFromSpeed(0)).toBeNull();
  });

  test('formats as M:SS /km', () => {
    expect(formatPace(272)).toBe('4:32 /km');
    expect(formatPace(300)).toBe('5:00 /km');
    expect(formatPace(299.6)).toBe('5:00 /km'); // rounding never produces 4:60
    expect(formatPace(59.5)).toBe('1:00 /km');
    expect(formatPace(272, false)).toBe('4:32');
  });

  test('invalid or absurd paces show a placeholder, not a number', () => {
    expect(formatPace(null)).toBe('--:-- /km');
    expect(formatPace(Infinity)).toBe('--:-- /km');
    expect(formatPace(-5)).toBe('--:-- /km');
    expect(formatPace(4000)).toBe('--:-- /km');
  });

  test('distance and time formatting', () => {
    expect(formatKm(3421)).toBe('3.42 km');
    expect(formatKm(12_345)).toBe('12.3 km');
    expect(formatElapsed(65_000)).toBe('1:05');
    expect(formatElapsed(3_909_000)).toBe('1:05:09');
  });

  test('MAS is shown to athletes as a pace, never m/s', () => {
    expect(formatMas(4)).toBe('4:10 /km');
    expect(formatMas(4)).not.toMatch(/m\/s/);
    const r = paceRangeFromMas(4, 0.85, 0.9);
    expect(r.fastSecPerKm).toBeLessThan(r.slowSecPerKm);
  });

  test('pace comparison against a target range', () => {
    const range = { fastSecPerKm: 240, slowSecPerKm: 260 };
    expect(comparePace(230, range)).toBe('faster');
    expect(comparePace(250, range)).toBe('within');
    expect(comparePace(270, range)).toBe('slower');
    expect(comparePace(null, range)).toBeNull();
    expect(comparePace(250, undefined)).toBeNull();
  });

  test('haversine sanity check', () => {
    expect(haversineM(pt(0, 0), pt(100, 0))).toBeCloseTo(100, 0);
  });
});

describe('distance accumulation', () => {
  test('steady running accumulates distance and gives the right pace', () => {
    let s = startRun(INITIAL_RUN, T0);
    s = runFor(s, 4, 120); // 4 m/s for 2 minutes = 480 m, pace 4:10/km
    expect(s.distanceM).toBeCloseTo(480, -1);
    const end = T0 + 120_000;
    expect(averagePace(s, end)).toBeGreaterThan(240);
    expect(averagePace(s, end)).toBeLessThan(260);
    expect(currentPace(s, end)).toBeCloseTo(250, -1);
  });

  test('records kilometre splits', () => {
    let s = startRun(INITIAL_RUN, T0);
    s = runFor(s, 4, 520); // ~2.08 km
    expect(s.splits.map((x) => x.km)).toEqual([1, 2]);
    for (const sp of s.splits) expect(sp.sec).toBeGreaterThan(240);
    for (const sp of s.splits) expect(sp.sec).toBeLessThan(260);
  });

  test('no points means no distance and no pace (never invented)', () => {
    const s = startRun(INITIAL_RUN, T0);
    expect(s.distanceM).toBe(0);
    expect(currentPace(s, T0 + 60_000)).toBeNull();
    expect(averagePace(s, T0 + 60_000)).toBeNull();
    expect(signalState(s, T0 + 5000)).toBe('searching');
    expect(summarise(s, T0 + 60_000).avgPaceSecPerKm).toBeNull();
  });

  test('points before the run starts are ignored for distance', () => {
    let s = addPoint(INITIAL_RUN, pt(0, 0));
    s = addPoint(s, pt(50, 10_000));
    expect(s.distanceM).toBe(0);
  });
});

describe('GPS filtering', () => {
  test('inaccurate fixes are rejected', () => {
    let s = startRun(INITIAL_RUN, T0);
    s = addPoint(s, pt(0, 0));
    s = addPoint(s, pt(40, 10_000, 60)); // accuracy 60 m
    expect(s.distanceM).toBe(0);
    expect(s.rejectedPoints).toBe(1);
  });

  test('implausible jumps are rejected', () => {
    let s = startRun(INITIAL_RUN, T0);
    s = addPoint(s, pt(0, 0));
    s = addPoint(s, pt(200, 2000)); // 100 m/s
    expect(s.distanceM).toBe(0);
    s = addPoint(s, pt(8, 3000)); // back to a believable track
    expect(s.distanceM).toBeGreaterThan(0);
    expect(s.distanceM).toBeLessThan(15);
  });

  test('duplicate and out-of-order timestamps are rejected', () => {
    let s = startRun(INITIAL_RUN, T0);
    s = addPoint(s, pt(0, 0));
    s = addPoint(s, pt(10, 2000));
    const before = s.distanceM;
    s = addPoint(s, pt(20, 2000));
    s = addPoint(s, pt(30, 1000));
    expect(s.distanceM).toBe(before);
  });

  test('invalid coordinates are rejected safely', () => {
    let s = startRun(INITIAL_RUN, T0);
    s = addPoint(s, { latitude: NaN, longitude: 0, accuracy: 5, speed: null, timestamp: T0 });
    s = addPoint(s, { latitude: 120, longitude: 0, accuracy: 5, speed: null, timestamp: T0 + 1000 });
    expect(s.rejectedPoints).toBe(2);
    expect(s.distanceM).toBe(0);
  });

  test('standing still with GPS jitter creates no fake distance', () => {
    let s = startRun(INITIAL_RUN, T0);
    // 5 minutes of jitter of up to ±4 m around one spot, accuracy 10 m, device reports ~0 speed.
    for (let i = 0; i <= 300; i++) {
      const jitter = Math.sin(i * 1.7) * 4;
      s = addPoint(s, pt(jitter, i * 1000, 10, 0.2));
    }
    expect(s.distanceM).toBe(0);
    expect(currentPace(s, T0 + 300_000)).toBeNull();
  });

  test('slow genuine movement still accumulates (anchor kept within noise)', () => {
    let s = startRun(INITIAL_RUN, T0);
    // Walking 1.2 m/s: each 1-second step is below the noise threshold, but it adds up.
    for (let i = 0; i <= 60; i++) s = addPoint(s, pt(1.2 * i, i * 1000, 6, null));
    expect(s.distanceM).toBeGreaterThan(55);
    expect(s.distanceM).toBeLessThan(80);
  });

  test('a long gap (background / lost signal) is not bridged with distance and is excluded from pace', () => {
    let s = startRun(INITIAL_RUN, T0);
    s = runFor(s, 4, 60); // 240 m in 60 s
    const before = s.distanceM;
    s = addPoint(s, pt(240 + 400, 160_000)); // 100 s later, 400 m away
    expect(s.distanceM).toBe(before);
    expect(s.untrackedMs).toBe(100_000);
    s = runFor(s, 4, 60, 640, 160_000);
    const end = T0 + 220_000;
    expect(trackedMs(s, end)).toBe(120_000);
    expect(averagePace(s, end)).toBeCloseTo(250, -1);
    expect(signalState(s, end + 20_000)).toBe('lost');
  });

  test('losing GPS until the finish does not slow the average pace', () => {
    let s = startRun(INITIAL_RUN, T0);
    s = runFor(s, 4, 100);
    s = finishRun(s, T0 + 160_000); // 60 s with no fixes at the end
    expect(s.untrackedMs).toBe(60_000);
    expect(summarise(s, T0 + 160_000).avgPaceSecPerKm).toBeCloseTo(250, -1);
  });
});

describe('pause, resume and finish', () => {
  test('time and distance stop while paused; no distance across a pause', () => {
    let s = startRun(INITIAL_RUN, T0);
    s = runFor(s, 4, 60);
    const d1 = s.distanceM;
    s = pauseRun(s, T0 + 60_000);
    // Moves 300 m while paused (e.g. walks to a new spot)
    s = addPoint(s, pt(540, 120_000));
    expect(s.distanceM).toBe(d1);
    s = resumeRun(s, T0 + 120_000);
    s = runFor(s, 4, 60, 540, 120_000);
    const end = T0 + 180_000;
    expect(s.distanceM).toBeCloseTo(d1 + 240, -1);
    expect(summarise(s, end).activeSec).toBe(120);
  });

  test('transitions are idempotent — double pause/resume/finish cannot duplicate time', () => {
    let s = startRun(INITIAL_RUN, T0);
    s = startRun(s, T0 + 5000); // ignored
    expect(s.startedAt).toBe(T0);
    s = pauseRun(s, T0 + 10_000);
    s = pauseRun(s, T0 + 50_000); // ignored
    s = resumeRun(s, T0 + 60_000);
    s = resumeRun(s, T0 + 70_000); // ignored
    s = finishRun(s, T0 + 80_000);
    const total = summarise(s, T0 + 80_000).activeSec;
    s = finishRun(s, T0 + 999_000); // ignored
    expect(summarise(s, T0 + 999_000).activeSec).toBe(total);
    expect(total).toBe(30);
  });

  test('finishing an idle run does nothing', () => {
    expect(finishRun(INITIAL_RUN, T0).status).toBe('idle');
  });

  test('points after finishing are ignored', () => {
    let s = startRun(INITIAL_RUN, T0);
    s = runFor(s, 4, 30);
    s = finishRun(s, T0 + 30_000);
    const d = s.distanceM;
    s = addPoint(s, pt(500, 60_000));
    expect(s.distanceM).toBe(d);
  });
});

describe('session persistence', () => {
  test('run state survives a JSON round trip (app restart)', () => {
    let s = startRun(INITIAL_RUN, T0);
    s = runFor(s, 4, 30);
    const restored = restoreRun(JSON.parse(JSON.stringify(s)));
    expect(restored).not.toBeNull();
    expect(restored!.distanceM).toBe(s.distanceM);
    expect(restored!.status).toBe('running');
  });

  test('after a restart, the gap is untracked rather than invented', () => {
    let s = startRun(INITIAL_RUN, T0);
    s = runFor(s, 4, 30);
    let r = restoreRun(JSON.parse(JSON.stringify(s)))!;
    r = addPoint(r, pt(120 + 500, 330_000)); // reopened 5 minutes later, 500 m away
    expect(r.distanceM).toBe(s.distanceM);
    expect(r.untrackedMs).toBe(300_000);
  });

  test('corrupted or missing saved data is rejected safely', () => {
    expect(restoreRun(null)).toBeNull();
    expect(restoreRun('garbage')).toBeNull();
    expect(restoreRun({ status: 'flying', distanceM: 10, activeMsBanked: 0 })).toBeNull();
    expect(restoreRun({ status: 'running', distanceM: -5, activeMsBanked: 0 })).toBeNull();
    expect(restoreRun({ status: 'running', distanceM: 100, activeMsBanked: 0 })?.samples).toEqual([]);
  });

  test('summary contains the values that are saved with the session', () => {
    let s = startRun(INITIAL_RUN, T0);
    s = runFor(s, 4, 300);
    s = finishRun(s, T0 + 300_000);
    const sum = summarise(s, T0 + 300_000);
    expect(sum.source).toBe('gps');
    expect(sum.distanceM).toBeGreaterThan(1150);
    expect(sum.activeSec).toBe(300);
    expect(sum.splits).toHaveLength(1);
    expect(JSON.parse(JSON.stringify(sum))).toEqual(sum);
  });

  test('rules stay within sensible bounds', () => {
    expect(GPS_RULES.maxSpeedMps).toBeGreaterThan(10); // never rejects a real sprint
    expect(GPS_RULES.maxAccuracyM).toBeLessThanOrEqual(30);
  });
});
