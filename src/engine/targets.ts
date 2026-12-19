/**
 * Personal running targets from test data.
 *
 * MAS comes from the 1200 m time trial (MAS = 1200 m ÷ time), the method on
 * the player's coaching sheets. Note: a 1.2 km trial's average
 * speed tends to be a little above true MAS (Bellenger et al. 2015), so targets
 * may run slightly hard — see evidence 'mas-1200-method'.
 */
import type { TestResult } from '@/types';
import { LIFT_TEST_IDS, type LiftId, type LiftMaxes } from './overload';
import { masFrom1200 } from './running';

export const MAS_TEST_ID = 'time-trial-1200';

/** Plausible MAS range for adult field-sport players (m/s); outside it we ignore the result as a likely typo. */
const MAS_MIN = 3.0;
const MAS_MAX = 6.5;

export function masFromTimeTrial(seconds: number): number | null {
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  const mas = 2000 / seconds;
  return mas >= MAS_MIN && mas <= MAS_MAX ? mas : null;
}

const newestFirst = (a: TestResult, b: TestResult) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date));

/** Most recent valid 1200 m result. */
export function latestMas(results: TestResult[]): number | null {
  for (const r of results.filter((x) => x.testId === MAS_TEST_ID).sort(newestFirst)) {
    const mas = masFrom1200(r.value);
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

/** Latest recorded 3RM (kg) for each tested lift. */
export function latestLiftMaxes(results: TestResult[]): LiftMaxes {
  const out: LiftMaxes = {};
  for (const lift of Object.keys(LIFT_TEST_IDS) as LiftId[]) {
    const latest = results.filter((r) => r.testId === LIFT_TEST_IDS[lift] && r.value > 0).sort(newestFirst)[0];
    if (latest) out[lift] = latest.value;
  }
  return out;
}
