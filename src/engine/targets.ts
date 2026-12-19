/**
 * Personal running targets from test data.
 *
 * A 2 km time trial's average speed is used as an estimate of maximal aerobic
 * speed (MAS) — see evidence 'bellenger-2015-mas'. Percent-of-MAS targets are
 * coaching convention ('mas-percent-convention'), not validated GAA thresholds.
 * With no valid test, sessions fall back to effort-based targets.
 */
import type { TestResult } from '@/types';

export const MAS_TEST_ID = 'time-trial-2km';

/** Plausible MAS range for adult field-sport players (m/s); outside it we ignore the result as a likely typo. */
const MAS_MIN = 3.0;
const MAS_MAX = 6.5;

export function masFromTimeTrial(seconds: number): number | null {
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  const mas = 2000 / seconds;
  return mas >= MAS_MIN && mas <= MAS_MAX ? mas : null;
}

/** Uses the most recent valid 2 km time trial. */
export function latestMas(results: TestResult[]): number | null {
  const tts = results
    .filter((r) => r.testId === MAS_TEST_ID)
    .sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)));
  for (const r of tts) {
    const mas = masFromTimeTrial(r.value);
    if (mas) return mas;
  }
  return null;
}

const round = (n: number, step: number) => Math.round(n / step) * step;

/** "Cover 63–69 m" for a timed rep at lowPct–highPct of MAS. */
export function distanceForTime(mas: number, seconds: number, lowPct: number, highPct: number): string {
  const lo = round(mas * seconds * lowPct, seconds >= 60 ? 10 : 1);
  const hi = round(mas * seconds * highPct, seconds >= 60 ? 10 : 1);
  return `Cover about ${lo}–${hi} m per rep`;
}

/** "Each 100 m in 25–27 s" for a distance rep at lowPct–highPct of MAS. */
export function timeForDistance(mas: number, metres: number, lowPct: number, highPct: number): string {
  const fast = Math.round(metres / (mas * highPct));
  const slow = Math.round(metres / (mas * lowPct));
  return `Each ${metres} m in about ${fast}–${slow} s`;
}

/** Target pace range (seconds per km) for running at lowPct–highPct of MAS. */
export function paceRangeFromMas(mas: number, lowPct: number, highPct: number): { fastSecPerKm: number; slowSecPerKm: number } {
  return { fastSecPerKm: Math.round(1000 / (mas * highPct)), slowSecPerKm: Math.round(1000 / (mas * lowPct)) };
}

/** MAS shown to athletes as a pace, never as m/s. */
export function formatMas(mas: number): string {
  const sec = Math.round(1000 / mas);
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} /km`;
}
