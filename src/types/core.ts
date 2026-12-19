/**
 * Types for the core session library (the player's own sessions) and the
 * MAS-based running engine.
 */
export type { PlayerWant, Position, Sport } from './index';

/** Movement qualities, used to explain sessions and to tailor them by position. */
export type MovementTag =
  | 'mobility'
  | 'activation'
  | 'acceleration'
  | 'max-velocity'
  | 'change-of-direction'
  | 'lateral'
  | 'rotation'
  | 'plyometric'
  | 'isometric'
  | 'squat'
  | 'hinge'
  | 'single-leg'
  | 'upper-push'
  | 'upper-pull'
  | 'arms'
  | 'trunk'
  | 'calf'
  | 'adductor'
  | 'hamstring'
  | 'grip'
  | 'power'
  | 'testing';

export interface Exercise {
  name: string;
  sets: number;
  /** As written in the source, e.g. "6–8", "8 each side", "30 s each side". */
  reps: string;
  /** Rest after this exercise / round (seconds), when the source gives one. */
  restSec?: number;
  notes?: string;
  tags: MovementTag[];
  /** True when the prescription could not be read in the source and was assumed. */
  assumed?: boolean;
}

export type GroupKind = 'warmup' | 'superset' | 'block' | 'test' | 'run-set';

export interface ExerciseGroup {
  /** "Warm-up", "A", "B", ... */
  label: string;
  kind: GroupKind;
  title: string;
  /** Accessory groups are the first to shrink when a player wants shorter sessions. */
  accessory?: boolean;
  exercises: Exercise[];
}

export type CoreCategory = 'speed' | 'gym' | 'plyometric' | 'primer' | 'testing' | 'pitch';

export interface CoreSession {
  id: string;
  title: string;
  category: CoreCategory;
  purpose: string;
  /** Duration stated on the source sheet, if any (minutes). */
  sourceMinutes?: number;
  source: string;
  groups: ExerciseGroup[];
}

// ---------- Running ----------

export type RunType = 'interval' | 'tempo' | 'aerobic';

export interface RunSet {
  label: string;
  onSec: number;
  offSec: number;
  reps: number;
  /** % of MAS (interval/aerobic) or of max speed (tempo). */
  percent: number;
  basis: 'MAS' | 'max speed';
  /** Target distance per rep in metres. */
  distanceM: number;
  /** Rest after the set (seconds); 0 for the last set. */
  restAfterSec: number;
  note?: string;
}

export interface RunSession {
  type: RunType;
  week: number;
  title: string;
  purpose: string;
  sets: RunSet[];
  /** Extra continuous running after the sets (tempo only). */
  steadyState?: { minutes: [number, number]; effort: string };
  effort: string;
  progressionNote: string;
}
