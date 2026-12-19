/**
 * MAS-based running engine, built from the player's running spreadsheet
 * (Calculations, Interval Running (Eurofit), Extensive Tempo, Aerobic Capacity).
 *
 *  MAS (m/s)      = 1200 m ÷ 1200 m test time (s)      [sheet divides distance by time]
 *  Interval reps  = % of MAS × seconds on               [110% / 120% MAS]
 *  Aerobic reps   = % of MAS × seconds on               [80% weeks 1–4, 85% weeks 5–8]
 *  Tempo reps     = 70% of MAX SPEED × seconds on − 7 m [max speed chosen by the player; the sheet's
 *                   tempo table is consistently 7 m below 70% × speed × time, a standing-start allowance]
 *
 * Progressions are the sheet's own:
 *  - Interval: each week add 2 m to every rep for 4 weeks; add a rep to the final set in weeks 3 & 4.
 *  - Tempo: each week add a rep to the first and second sets.
 *  - Aerobic: after 2 weeks add a rep to each set.
 *
 * Weeks 9–12 are not on the sheets. FORGE holds the week-8 level in weeks 9–11
 * and uses week 12 for the 1200 m retest (assumption — confirm with the coach).
 *
 * Internally speeds are m/s; athletes only ever see pace (min/km) or km/h.
 */
import type { RunSession, RunSet, RunType } from '@/types/core';

export const MAS_TEST_DISTANCE_M = 1200;

/** Plausible MAS range for adult field-sport players (m/s). Outside it, the input is treated as a typo. */
const MAS_MIN = 3.0;
const MAS_MAX = 6.5;

export function masFrom1200(seconds: number): number | null {
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  const mas = MAS_TEST_DISTANCE_M / seconds;
  return mas >= MAS_MIN && mas <= MAS_MAX ? mas : null;
}

/** Parses "4:35", "4.35" is NOT accepted (ambiguous). Plain seconds "275" are accepted. */
export function parseTime(input: string): number | null {
  const t = input.trim();
  if (/^\d+$/.test(t)) return Number(t);
  const m = /^(\d{1,2}):([0-5]\d)$/.exec(t);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

export function formatPace(mps: number): string {
  const sec = Math.round(1000 / mps);
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} /km`;
}

export function formatKmh(mps: number): string {
  return `${(mps * 3.6).toFixed(1)} km/h`;
}

/** Max-speed options from the sheet (m/s). Shown to the player in km/h. */
export const MAX_SPEED_OPTIONS = [9.3, 9.2, 9.0, 8.7, 8.52, 8.4, 8.25, 8.1, 7.8, 7.5];
/** Used when the player doesn't know their max speed — clearly labelled as an estimate. */
export const DEFAULT_MAX_SPEED = 8.4;

const round = (n: number) => Math.round(n);

/** The sheet's tempo distances are 7 m short of 70% × max speed × time (standing start). */
export const TEMPO_START_ALLOWANCE_M = 7;

/** Block (1 = weeks 1–4, 2 = weeks 5–12) and week within block (0–3, held at 3 from week 9). */
export function blockPosition(week: number): { block: 1 | 2; wib: number } {
  const w = Math.min(12, Math.max(1, week));
  if (w <= 4) return { block: 1, wib: w - 1 };
  return { block: 2, wib: Math.min(3, w - 5) };
}

export interface RunOptions {
  /** Drop the final set to shorten the session. */
  short?: boolean;
  /** Reduce volume (e.g. goalkeepers): keep only the first two sets. */
  reduced?: boolean;
}

function finish(sets: RunSet[], opts: RunOptions): RunSet[] {
  let out = sets;
  if (opts.reduced && out.length > 2) out = out.slice(0, 2);
  if (opts.short && out.length > 1) out = out.slice(0, out.length - 1);
  return out.map((s, i) => ({ ...s, restAfterSec: i === out.length - 1 ? 0 : s.restAfterSec }));
}

export function intervalSession(week: number, mas: number, opts: RunOptions = {}): RunSession {
  const { block, wib } = blockPosition(week);
  const add = 2 * wib;
  const extraFinal = wib >= 2 ? 1 : 0;
  const spec: [number, number, number, number][] =
    block === 1
      ? [
          [20, 20, 8, 1.1],
          [15, 15, 8, 1.1],
          [30, 45, 6, 1.2],
        ]
      : [
          [20, 30, 8, 1.2],
          [15, 15, 8, 1.2],
          [30, 30, 6, 1.2],
        ];
  const sets: RunSet[] = spec.map(([on, off, reps, pct], i) => ({
    label: `Set ${String.fromCharCode(65 + i)}`,
    onSec: on,
    offSec: off,
    reps: reps + (i === spec.length - 1 ? extraFinal : 0),
    percent: Math.round(pct * 100),
    basis: 'MAS',
    distanceM: round(pct * mas * on) + add,
    restAfterSec: 180,
  }));
  return {
    type: 'interval',
    week,
    title: 'Interval Running',
    purpose: 'Short, hard intervals above your MAS — repeat high-intensity running and recovery between efforts.',
    sets: finish(sets, opts),
    effort: 'Hard. Hit your distance on every rep; if you miss it twice, end the set.',
    progressionNote: 'Each week the distance goes up by 2 m per rep; in weeks 3 and 4 of each block the final set gets an extra rep.',
  };
}

export function tempoSession(week: number, maxSpeed: number, opts: RunOptions = {}): RunSession {
  const { block, wib } = blockPosition(week);
  const spec: [number, number, number, number, string?][] =
    block === 1
      ? [
          [20, 40, 6, 150],
          [20, 40, 6, 150],
          [30, 60, 6, 0],
        ]
      : [
          [15, 30, 8, 180],
          [20, 40, 8, 180],
          [30, 60, 6, 0, 'Turn after 15 s'],
        ];
  const sets: RunSet[] = spec.map(([on, off, reps, rest, note], i) => ({
    label: `Set ${String.fromCharCode(65 + i)}`,
    onSec: on,
    offSec: off,
    reps: reps + (i < 2 ? wib : 0),
    percent: 70,
    basis: 'max speed',
    distanceM: round(0.7 * maxSpeed * on - TEMPO_START_ALLOWANCE_M),
    restAfterSec: rest,
    note,
  }));
  return {
    type: 'tempo',
    week,
    title: 'Extensive Tempo',
    purpose: 'Relaxed running at 70% of your max speed with good front-side technique — aerobic base without the stress of sprinting.',
    sets: finish(sets, opts),
    steadyState: { minutes: [6, 8], effort: 'RPE 6–7 — able to talk (HR roughly 140–165)' },
    effort: 'Relaxed. The first rep should feel as easy as the last; if quality drops, slow down.',
    progressionNote: 'Each week add another rep to the first and second sets.',
  };
}

export function aerobicSession(week: number, mas: number, opts: RunOptions = {}): RunSession {
  const { block, wib } = blockPosition(week);
  const pct = block === 1 ? 0.8 : 0.85;
  const baseReps = block === 1 ? 2 : 3;
  const reps = baseReps + (wib >= 2 ? 1 : 0);
  const sets: RunSet[] = [3, 4, 5].map((min, i) => ({
    label: `Set ${String.fromCharCode(65 + i)}`,
    onSec: min * 60,
    offSec: 60,
    reps,
    percent: Math.round(pct * 100),
    basis: 'MAS',
    distanceM: round(pct * mas * min * 60),
    restAfterSec: 180,
  }));
  return {
    type: 'aerobic',
    week,
    title: 'Aerobic Capacity',
    purpose: 'Longer runs at 80–85% of MAS — the aerobic engine that helps you recover between efforts over a match.',
    sets: finish(sets, opts),
    effort: '60–70% effort. Shouldn’t be wiped out after each rep, but not taking it too easy either.',
    progressionNote: 'After two weeks, add another rep to each set.',
  };
}

export function runSession(type: RunType, week: number, mas: number, maxSpeed: number, opts: RunOptions = {}): RunSession {
  if (type === 'interval') return intervalSession(week, mas, opts);
  if (type === 'tempo') return tempoSession(week, maxSpeed, opts);
  return aerobicSession(week, mas, opts);
}

/** Total minutes for a running session (excluding warm-up), including recoveries and steady state. */
export function runMinutes(s: RunSession): number {
  const sec = s.sets.reduce((t, set) => t + set.reps * set.onSec + (set.reps - 1) * set.offSec + set.restAfterSec, 0);
  const steady = s.steadyState ? s.steadyState.minutes[0] * 60 : 0;
  return Math.round((sec + steady) / 60);
}

/** Pace of a rep, from its distance and time. */
export function repPace(set: RunSet): string {
  return formatPace(set.distanceM / set.onSec);
}
