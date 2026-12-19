/**
 * Shared context and helpers for building sessions.
 */
import type { Capacity, Equipment, Experience, ExercisePrescription, Pathway, Phase, Position, SessionBlock, Sport } from '@/types';
import { equipmentNeeded, resolveExercise } from './exercises';
import type { PositionProfile } from './positions';

export interface BuildContext {
  week: number;
  pathway: Pathway;
  experience: Experience;
  capacity: Capacity;
  sport: Sport;
  position: Position;
  positionProfile: PositionProfile;
  equipment: Equipment[];
  phase: Phase;
  isUnload: boolean;
  /** Volume multiplier for unload/taper weeks (1 = normal). */
  volume: number;
  theme: string;
  objective: string;
  /** Estimated maximal aerobic speed (m/s) from a 2 km time trial, if any. */
  mas: number | null;
  /** Whether the week includes a separate Strength & Power session. */
  hasStrengthPower: boolean;
  readyForRepeatedSprints: boolean;
}

export const byPath = <T,>(ctx: BuildContext, club: T, performance: T): T => (ctx.pathway === 'club' ? club : performance);
export const byCapacity = <T,>(ctx: BuildContext, low: T, moderate: T, high: T): T =>
  ctx.capacity === 'low' ? low : ctx.capacity === 'moderate' ? moderate : high;

/** Scales a count by a factor, never below `min`. */
export const scale = (n: number, factor: number, min = 1) => Math.max(min, Math.round(n * factor));

export const RIR = {
  r4: 'Effort 6/10 · about 4 reps in reserve — technique focus',
  r34: 'Effort 6–7/10 · 3–4 reps in reserve',
  r3: 'Effort 7/10 · about 3 reps in reserve',
  r23: 'Effort 7–8/10 · 2–3 reps in reserve',
  r2: 'Effort 8/10 · about 2 reps in reserve',
  r12: 'Effort 8–9/10 · 1–2 reps in reserve — never to failure',
  fast: 'Every rep fast · 2–3 reps in reserve; stop the set if bar speed slows',
  power: 'Maximal speed of movement · full reset between reps',
  control: 'Controlled · smooth technique, no grinding',
} as const;

export function ex(
  ctx: BuildContext,
  id: string,
  sets: number,
  reps: string,
  restSec: number,
  effort: string,
  opts: { holdSec?: number; perSide?: boolean; progression?: string } = {},
): ExercisePrescription {
  const { exercise, substituted } = resolveExercise(id, ctx.equipment);
  return {
    type: 'exercise',
    exerciseId: exercise.id,
    name: exercise.name,
    sets: Math.max(1, sets),
    reps,
    holdSec: opts.holdSec,
    perSide: opts.perSide,
    restSec,
    effort,
    cues: exercise.cues,
    progression: opts.progression ?? exercise.progression,
    regression: exercise.regression,
    equipment: equipmentNeeded(exercise, ctx.equipment),
    substituted,
    bodyAreas: exercise.bodyAreas,
  };
}

export function block(id: string, title: string, kind: SessionBlock['kind'], items: SessionBlock['items'], note?: string): SessionBlock {
  return { id, title, kind, items, note };
}
