/**
 * Weekly scheduler.
 *
 * Places the week's FORGE sessions on the player's available days around any
 * fixed club training days (which count as demanding days). It tries every
 * arrangement (at most a few thousand) and picks the lowest "penalty".
 * Penalties are simple, documented numbers so behaviour is predictable.
 */
import type { Intensity, SlotKey, Weekday } from '@/types';
import { SLOT_LOAD } from '@/data/slotLabels';

export const PENALTIES = {
  /** Two demanding days back to back (club sessions count as demanding). */
  highHigh: 10,
  /** Speed day straight after interval running, plyometrics or club training (tired legs ruin sprint quality). */
  speedAfterHard: 4,
  /** A moderate day next to a demanding day. */
  highModerate: 2,
  moderateModerate: 1,
  /** Each run of three consecutive training days. */
  threeInARow: 1,
} as const;

export interface Placement {
  slot: SlotKey;
  weekday: Weekday;
}

type DaySlot = SlotKey | 'club' | null;
type DayMap = DaySlot[]; // index = weekday

function load(slot: DaySlot): Intensity | null {
  if (slot === 'club') return 'high';
  return slot ? SLOT_LOAD[slot] : null;
}

/** Penalty for a full week. The week wraps (Sunday → Monday) because weeks repeat. */
export function scoreWeek(days: DayMap): number {
  let score = 0;
  for (let d = 0; d < 7; d++) {
    const a = days[d];
    const b = days[(d + 1) % 7];
    const c = days[(d + 2) % 7];
    const la = load(a);
    const lb = load(b);
    if (la && lb) {
      if (la === 'high' && lb === 'high') score += PENALTIES.highHigh;
      else if ((la === 'high' && lb === 'moderate') || (la === 'moderate' && lb === 'high')) score += PENALTIES.highModerate;
      else if (la === 'moderate' && lb === 'moderate') score += PENALTIES.moderateModerate;
      if ((a === 'interval' || a === 'plyo' || a === 'club') && (b === 'speed' || b === 'speed2')) score += PENALTIES.speedAfterHard;
      if (c) score += PENALTIES.threeInARow;
    }
  }
  return score;
}

function combinations<T>(items: T[], k: number): T[][] {
  if (k === 0) return [[]];
  if (items.length < k) return [];
  const [first, ...rest] = items;
  return [...combinations(rest, k - 1).map((c) => [first, ...c]), ...combinations(rest, k)];
}

function permutations<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items];
  return items.flatMap((item, i) => permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((p) => [item, ...p]));
}

/**
 * Chooses days and order for the given slots, avoiding club days.
 * Deterministic: ties go to the first arrangement found.
 */
export function scheduleWeek(slots: SlotKey[], available: Weekday[], clubDays: Weekday[] = []): Placement[] {
  const days = [...new Set(available)].filter((d) => !clubDays.includes(d)).sort((a, b) => a - b);
  const count = Math.min(slots.length, days.length);
  const usedSlots = slots.slice(0, count);
  let best: { score: number; placement: Placement[] } | null = null;

  for (const daySet of combinations(days, count)) {
    for (const order of permutations(usedSlots)) {
      const map: DayMap = Array(7).fill(null);
      clubDays.forEach((d) => (map[d] = 'club'));
      daySet.forEach((d, i) => (map[d] = order[i]));
      const score = scoreWeek(map);
      if (!best || score < best.score) {
        best = { score, placement: daySet.map((d, i) => ({ slot: order[i], weekday: d })) };
      }
    }
  }
  return best ? best.placement : [];
}

/** Plain-English explanation of where a session sits relative to its neighbours. */
export function describePlacement(placements: Placement[], target: Placement, clubDays: Weekday[] = []): { note: string; warning?: string } {
  const at = (d: number): DaySlot => {
    const day = ((d + 7) % 7) as Weekday;
    if (clubDays.includes(day)) return 'club';
    return placements.find((p) => p.weekday === day)?.slot ?? null;
  };
  const prev = at(target.weekday - 1);
  const next = at(target.weekday + 1);
  const mine = SLOT_LOAD[target.slot];
  const prevLoad = load(prev);
  const nextLoad = load(next);
  const name = (s: DaySlot) => (s === 'club' ? 'club training' : s === null ? 'a rest day' : load(s) === 'low' ? 'a lighter day' : 'another session');

  if (mine === 'high') {
    if (prevLoad === 'high') {
      return {
        note: `Your available days place this straight after ${prev === 'club' ? 'club training' : 'another demanding session'}.`,
        warning: 'Back-to-back demanding days. Keep quality high, take full recoveries and end a set early if your speed or technique drops.',
      };
    }
    return { note: `Follows ${name(prev)}, so you arrive fresh for high-quality work, with ${name(next)} afterwards.` };
  }
  if (mine === 'moderate') {
    if (prevLoad === 'high' || nextLoad === 'high') {
      return { note: `Sits beside ${prev === 'club' || next === 'club' ? 'club training' : 'a demanding day'}. Running here is controlled and the gym work avoids heavy leg loading where possible.` };
    }
    return { note: 'A moderate day placed between your demanding sessions.' };
  }
  return { note: 'A lower-load day that keeps you moving while you recover from harder sessions.' };
}

// ---------- Full week: gym days, fixed hip days, running on top ----------

export interface DayPlan {
  weekday: Weekday;
  /** Sessions on this day, in the order to do them. */
  slots: SlotKey[];
}

const RUN_SLOTS = new Set<SlotKey>(['interval', 'aerobic', 'tempo', 'mas-test']);

/**
 * Cost of doing a run on the same day as another session. Intervals pair
 * best with upper body (legs fresh for heavy lifting another day) and worst
 * with heavy legs or plyometrics; tempo is easy enough to go almost anywhere.
 */
export const PAIR_COST: Record<'interval' | 'aerobic' | 'tempo' | 'mas-test', Partial<Record<SlotKey, number>>> = {
  /** The 1200 m time trial needs fresh legs: its own day, or before upper body / mobility. */
  'mas-test': { upper: 2, hips: 2, hips2: 2, speed: 6, speed2: 6, plyo: 12, strength: 12 },
  interval: { upper: 1, speed: 3, speed2: 3, hips: 2, hips2: 2, plyo: 8, strength: 8 },
  aerobic: { upper: 1, hips: 1, hips2: 1, speed: 3, speed2: 3, plyo: 5, strength: 6 },
  tempo: { hips: 0, hips2: 0, upper: 1, speed: 2, speed2: 2, plyo: 3, strength: 3 },
};

export const LAYOUT_PENALTIES = {
  /** Running on two days in a row. */
  runBackToBack: 6,
  /** A run on its own day (one less rest day). */
  extraDay: 2,
  /** Three sessions on one day. */
  threeSessions: 6,
  /** Training every day of the week. */
  noRestDay: 20,
  sixDays: 3,
  /** A gym session on a hip mobility day. */
  shareHipDay: 3,
} as const;

/** Order on a shared day: the 1200 m test first (fresh legs), then sprints, running, the gym, mobility last. */
const DAY_ORDER: SlotKey[] = ['mas-test', 'speed', 'speed2', 'interval', 'aerobic', 'tempo', 'strength', 'upper', 'plyo', 'custom', 'bike', 'recovery', 'hips', 'hips2'];

function scoreLayout(days: SlotKey[][], club: Set<number>, gymDays: Set<number>): number {
  const dayLoad = (d: number): Intensity | null => {
    const loads = [...(club.has(d) ? (['high'] as Intensity[]) : []), ...days[d].map((s) => SLOT_LOAD[s])];
    return loads.includes('high') ? 'high' : loads.includes('moderate') ? 'moderate' : loads.length ? 'low' : null;
  };
  const hasRun = (d: number) => days[d].some((s) => RUN_SLOTS.has(s));
  const hardBefore = (d: number) => club.has(d) || days[d].some((s) => s === 'interval' || s === 'mas-test' || s === 'plyo');
  const isSpeed = (d: number) => days[d].some((s) => s === 'speed' || s === 'speed2');
  let score = 0;
  let used = 0;
  for (let d = 0; d < 7; d++) {
    const n = (d + 1) % 7;
    const la = dayLoad(d);
    const lb = dayLoad(n);
    if (la) used++;
    if (la && lb) {
      if (la === 'high' && lb === 'high') score += PENALTIES.highHigh;
      else if ((la === 'high' && lb === 'moderate') || (la === 'moderate' && lb === 'high')) score += PENALTIES.highModerate;
      else if (la === 'moderate' && lb === 'moderate') score += PENALTIES.moderateModerate;
      if (dayLoad((d + 2) % 7)) score += PENALTIES.threeInARow;
    }
    if (hardBefore(d) && isSpeed(n)) score += PENALTIES.speedAfterHard;
    if (days[d].includes('aerobic') && isSpeed(n)) score += 2;
    if (hasRun(d) && hasRun(n)) score += LAYOUT_PENALTIES.runBackToBack;
    const run = days[d].find((s) => RUN_SLOTS.has(s));
    if (run) {
      const others = days[d].filter((s) => s !== run);
      const kind = run as keyof typeof PAIR_COST;
      if (others.length === 0 && !gymDays.has(d) && !club.has(d)) score += LAYOUT_PENALTIES.extraDay;
      for (const o of others) score += PAIR_COST[kind][o] ?? 3;
    }
    if (days[d].length >= 3) score += LAYOUT_PENALTIES.threeSessions;
  }
  if (used === 7) score += LAYOUT_PENALTIES.noRestDay;
  else if (used === 6) score += LAYOUT_PENALTIES.sixDays;
  return score;
}

/**
 * Lays out a full week:
 *  1. Gym/speed sessions go on the player's days, kept apart by load, and
 *     off the hip mobility days unless that saves a rest day.
 *  2. Hip mobility is fixed on its days (Tue + Thu).
 *  3. Each run goes on its own free day or alongside a session, whichever
 *     keeps hard days apart, avoids running two days in a row and keeps rest
 *     days — every arrangement is tried and the lowest penalty wins.
 */
export function layoutWeek(
  gym: SlotKey[],
  runs: SlotKey[],
  fixed: { slot: SlotKey; weekday: Weekday }[],
  available: Weekday[],
  clubDays: Weekday[] = [],
): DayPlan[] {
  const forge = [...new Set(available)].filter((d) => !clubDays.includes(d)).sort((a, b) => a - b);
  const club = new Set<number>(clubDays);
  const fixedDays = new Set<number>(fixed.map((f) => f.weekday));
  const empty = (): SlotKey[][] => Array.from({ length: 7 }, () => []);
  const withFixed = empty();
  fixed.forEach((f) => withFixed[f.weekday].push(f.slot));

  // 1. Gym days: every arrangement on the player's days, scored with the hip days in place.
  //    Sharing a day with hip mobility costs a little, so it only happens when it saves a rest day or a clash.
  const count = Math.min(gym.length, forge.length);
  let gymBest: { score: number; days: SlotKey[][]; gymDays: Set<number> } | null = null;
  for (const daySet of combinations(forge, count)) {
    for (const order of permutations(gym.slice(0, count))) {
      const days = withFixed.map((x) => [...x]);
      daySet.forEach((d, i) => days[d].unshift(order[i]));
      const gymDays = new Set<number>(daySet);
      const score = scoreLayout(days, club, gymDays) + daySet.filter((d) => fixedDays.has(d)).length * LAYOUT_PENALTIES.shareHipDay;
      if (!gymBest || score < gymBest.score) gymBest = { score, days, gymDays };
    }
  }
  const base = gymBest?.days ?? withFixed;
  const gymDays = gymBest?.gymDays ?? new Set<number>();

  let best: { score: number; days: SlotKey[][] } = { score: Infinity, days: base };
  const tryRuns = (k: number) => {
    const chosen = runs.slice(0, k);
    const assign = (i: number, days: SlotKey[][], usedDays: Set<number>) => {
      if (i === chosen.length) {
        const score = scoreLayout(days, club, gymDays);
        if (score < best.score) best = { score, days: days.map((x) => [...x]) };
        return;
      }
      for (const d of forge) {
        if (usedDays.has(d)) continue;
        days[d].push(chosen[i]);
        usedDays.add(d);
        assign(i + 1, days, usedDays);
        usedDays.delete(d);
        days[d].pop();
      }
    };
    assign(0, base.map((x) => [...x]), new Set());
  };
  for (let k = runs.length; k >= 0 && best.score === Infinity; k--) tryRuns(Math.min(k, forge.length));

  return best.days
    .map((slots, weekday) => ({ weekday: weekday as Weekday, slots: [...slots].sort((a, b) => DAY_ORDER.indexOf(a) - DAY_ORDER.indexOf(b)) }))
    .filter((d) => d.slots.length > 0);
}
