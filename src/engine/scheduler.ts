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
