/**
 * Set-by-set gym logging and "what to lift this time" recommendations.
 *
 * Each logged set is weight (kg, or null for bodyweight) × reps. The
 * recommendation for a set is based on what the player did on that same set
 * of that exercise the previous time they logged it (double progression):
 *   - hit the top of the rep range      → add the increment, reps back to the bottom
 *   - inside the range                  → same weight, one more rep
 *   - below the range                   → same weight, aim for the bottom of the range
 *   - bodyweight                        → one more rep than last time
 *   - never done it                     → start from the tested 3RM figure if there is one
 * Standard coaching practice, not a validated prescription.
 */
import type { Completion } from '@/types';

export interface SetEntry {
  weightKg: number | null;
  reps: number | null;
}

/** Logged sets for one session: exercise key → sets in order. */
export type SessionSets = Record<string, SetEntry[]>;

export interface LogSpec {
  /** Shared across sessions, so history follows the exercise. */
  key: string;
  repRange: [number, number] | null;
  increment: number;
  bodyweight: boolean;
  /** Starting weight from a tested 3RM, used only when there is no history. */
  startKg: number | null;
}

export interface Recommendation {
  weightKg: number | null;
  reps: number | null;
  /** Plain-English reason, e.g. "You hit 8 reps last time — add 2.5 kg". */
  reason: string;
  last: SetEntry | null;
}

/** Most recent previous session in which this exercise was logged. */
export function previousSets(completions: Record<string, Completion>, key: string, excludePlannedId?: string): { date: string; sets: SetEntry[] } | null {
  const candidates = Object.values(completions)
    .filter((c) => c.plannedSessionId !== excludePlannedId && c.sets?.[key]?.some((s) => s && (s.reps !== null || s.weightKg !== null)))
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
  const c = candidates[0];
  return c ? { date: c.date, sets: c.sets![key] } : null;
}

const fmt = (kg: number) => `${Number(kg.toFixed(2))} kg`;

export function recommendSet(spec: LogSpec, setIndex: number, prev: SetEntry[] | null, today: SetEntry[] = []): Recommendation {
  const [lo, hi] = spec.repRange ?? [null, null];
  const last = prev ? prev[setIndex] ?? prev[prev.length - 1] ?? null : null;

  if (!last || (last.reps === null && last.weightKg === null)) {
    // No history yet: carry on from the set just done in this session.
    const earlier = today.slice(0, setIndex).reverse().find((e) => e && (e.weightKg !== null || e.reps !== null));
    if (earlier) {
      return { weightKg: earlier.weightKg, reps: earlier.reps ?? lo, reason: 'First time logging this — same as your last set.', last: null };
    }
    if (spec.startKg !== null && !spec.bodyweight) {
      return { weightKg: spec.startKg, reps: lo, reason: 'Starting weight from your Testing Day 3RM.', last: null };
    }
    return { weightKg: null, reps: lo, reason: spec.bodyweight ? 'First time — log your reps.' : 'First time — pick a weight you could lift a couple more times, then log it.', last: null };
  }

  const reps = last.reps ?? 0;
  if (spec.bodyweight || last.weightKg === null) {
    const target = hi !== null ? Math.max(reps + 1, lo ?? 0) : reps + 1;
    return { weightKg: last.weightKg, reps: target, reason: `${reps} reps last time — aim for ${target}.`, last };
  }

  const w = last.weightKg;
  if (hi !== null && reps >= hi) {
    return { weightKg: w + spec.increment, reps: lo, reason: `You hit ${reps} reps at ${fmt(w)} last time — add ${fmt(spec.increment)}.`, last };
  }
  if (lo !== null && reps < lo) {
    return { weightKg: w, reps: lo, reason: `${reps} reps at ${fmt(w)} last time — stay at this weight and aim for ${lo}.`, last };
  }
  const next = hi !== null ? Math.min(hi, reps + 1) : reps;
  return { weightKg: w, reps: next, reason: `${reps} reps at ${fmt(w)} last time — same weight, aim for ${next}.`, last };
}

/** Parses a box's text; blank or invalid → null. Accepts "82.5" or "82,5". */
export function parseNumber(text: string): number | null {
  const t = text.trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 && n <= 1000 ? n : null;
}

/** What gets logged when the set is ticked: typed values, or the grey suggestion for any blank box. */
export function entryFromInputs(weightText: string, repsText: string, rec: Recommendation): SetEntry {
  const weight = weightText.trim() === '' ? rec.weightKg : parseNumber(weightText);
  const reps = repsText.trim() === '' ? rec.reps : parseNumber(repsText);
  return { weightKg: weight, reps: reps === null ? null : Math.round(reps) };
}

export function formatSet(s: SetEntry): string {
  if (s.reps === null && s.weightKg === null) return '—';
  if (s.weightKg === null) return `${s.reps ?? '?'} reps`;
  return `${fmt(s.weightKg)} × ${s.reps ?? '?'}`;
}
