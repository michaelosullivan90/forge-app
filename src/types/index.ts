/**
 * FORGE domain types.
 * Everything the app stores or calculates is described here so screens,
 * training logic and persistence all agree on the same shapes.
 */

// ---------- Player profile ----------

export type Sport = 'football' | 'hurling';

export type PlayerWant = 'speed' | 'engine' | 'strength' | 'injury-proofing' | 'short-sessions';

export type Position =
  | 'goalkeeper'
  | 'full-back-line'
  | 'half-back-line'
  | 'midfield'
  | 'half-forward-line'
  | 'full-forward-line';

/** Structured gym/conditioning experience. */
export type Experience = 'novice' | 'intermediate' | 'advanced';

/** Player's own rating of their current conditioning. */
export type FitnessLevel = 'building' | 'solid' | 'high';

export type Goal = 'all-round' | 'engine' | 'speed-power' | 'strength' | 'body-composition';

/** How much running the player has done in the last 4–6 weeks. Sets conditioning volume. */
export type RunningBase = 'low' | 'moderate' | 'high';

/** Derived training capacity (running base + fitness, capped for novices). */
export type Capacity = 'low' | 'moderate' | 'high';

/** The two starting pathways FORGE supports. */
export type Pathway = 'club' | 'performance';

export type GymAccess = 'full-gym' | 'basic-gym' | 'home' | 'none';

export type Equipment =
  | 'barbell'
  | 'squat-rack'
  | 'bench'
  | 'trap-bar'
  | 'dumbbells'
  | 'kettlebell'
  | 'pull-up-bar'
  | 'cable'
  | 'bands'
  | 'box'
  | 'medicine-ball'
  | 'bike';

/** Areas a player can flag. FORGE never prescribes rehab for these. */
export type Limitation = 'hamstring' | 'groin' | 'knee' | 'ankle' | 'lower-back' | 'shoulder';

/** 0 = Monday … 6 = Sunday */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type TrainingLevel = 'standard' | 'inter-county';
export type RunningCount = 1 | 2 | 3;

export interface Profile {
  name: string;
  sport: Sport;
  position: Position;
  experience: Experience;
  fitnessLevel: FitnessLevel;
  goal: Goal;
  pathway: Pathway;
  gymAccess: GymAccess;
  equipment: Equipment[];
  trainingDays: Weekday[];
  limitations: Limitation[];
  limitationNotes: string;
  runningBase: RunningBase;
  /** Days the player already trains with their club (counted as demanding days). */
  clubTrainingDays: Weekday[];
  /** How many gym/speed sessions the player wants per week (2–5). Running is added on top (runningSessions). */
  preferredSessions: number;
  /** What the player wants most from the off-season (multi-select). */
  wants: PlayerWant[];
  /** Max sprint speed in m/s, used for tempo distances. Null = not known (an estimate is used). */
  maxSpeedMps: number | null;
  /** 'inter-county' = optional six-day high-low structure for high-level players. Default 'standard'. */
  level?: TrainingLevel;
  /** Running sessions per week on top of the gym plan (1–3). Default 2. */
  runningSessions?: RunningCount;
  /** ISO date (YYYY-MM-DD) of the Monday that week 1 begins. */
  startDate: string;
  createdAt: string;
}

// ---------- Programme & sessions ----------

export type SessionCategory =
  | 'speed-strength'
  | 'strength-power'
  | 'aerobic'
  | 'threshold'
  | 'conditioning'
  | 'repeated-effort'
  | 'recovery'
  | 'testing'
  // Core session library (the player's own sessions)
  | 'speed'
  | 'gym'
  | 'plyometric'
  | 'primer'
  | 'pitch'
  // MAS-based running
  | 'interval'
  | 'tempo'
  | 'aerobic-capacity'
  | 'mobility';

export type Intensity = 'low' | 'moderate' | 'high';

/** Running intensities are kept distinct — they are not interchangeable. */
export type RunIntensity =
  | 'easy'
  | 'tempo'
  | 'threshold'
  | 'high-intensity'
  | 'max-speed'
  | 'acceleration'
  | 'repeated-effort';

export type BlockKind =
  | 'speed'
  | 'power'
  | 'strength'
  | 'conditioning'
  | 'aerobic'
  | 'injury-reduction'
  | 'mobility'
  | 'test';

export interface WarmUpItem {
  name: string;
  detail: string;
  durationSec?: number;
}

export interface ExercisePrescription {
  type: 'exercise';
  exerciseId: string;
  name: string;
  sets: number;
  /** Human readable reps, e.g. "6", "8 each leg", "20 s each side". */
  reps: string;
  /** If set, each set is a timed hold/effort of this many seconds. */
  holdSec?: number;
  /** Timed hold performed on each side (holdSec applies per side). */
  perSide?: boolean;
  restSec: number;
  effort: string;
  cues: string[];
  progression: string;
  regression: string;
  equipment: Equipment[];
  /** Suggested figures for this week (progressive overload), when they apply. */
  suggestion?: string;
  /** Set-by-set kg × reps logging, for gym exercises. */
  log?: import('@/engine/setLog').LogSpec;
  /** True when the preferred exercise was swapped because of equipment. */
  substituted?: boolean;
  bodyAreas: Limitation[];
}

export interface RunPrescription {
  type: 'run';
  name: string;
  intensity: RunIntensity;
  sets: number;
  repsPerSet: number;
  /** Either a distance per rep… */
  distanceM?: number;
  /** …or a duration per rep (seconds). */
  durationSec?: number;
  effortTarget: string;
  /** Recovery between reps (seconds). */
  recoverySec: number;
  recoveryType: 'walk' | 'jog' | 'standing' | 'walk-back';
  /** Recovery between sets (seconds). */
  setRecoverySec: number;
  description: string;
  cues: string[];
  progression: string;
  regression: string;
  /** Personal target from test data (e.g. "Cover 68–74 m"), when available. */
  target?: string;
  /** Distance to reach in a timed rep (e.g. 92 m in 20 s), from test data. Used by the run tracker. */
  targetDistanceM?: number;
  /** Time to beat for a distance rep (seconds), from test data. */
  targetSec?: number;
  /** Personal target pace range in seconds per km, when test data allow it. */
  targetPace?: { fastSecPerKm: number; slowSecPerKm: number };
  /** False for sessions where GPS pace is meaningless (bike, swim, mobility). */
  gpsSuitable?: boolean;
  /** Total running volume in plain words. */
  totalVolume?: string;
  /** How to judge whether the session was done well. */
  completionCriteria?: string;
  lowImpactAlternative?: string;
  libraryId?: ConditioningType;
  /** Rest after the last rep of this item before the next item (seconds). */
  restAfterSec?: number;
}

export type ConditioningType =
  | 'easy-aerobic'
  | 'tempo'
  | 'aerobic-interval'
  | 'hia-interval'
  | 'acceleration'
  | 'max-speed'
  | 'change-of-direction'
  | 'repeated-effort'
  | 'repeated-sprint'
  | 'gk-explosive'
  | 'gaa-field';

export interface TestPrescription {
  type: 'test';
  testId: string;
  name: string;
  optional: boolean;
  instructions: string[];
}

export type BlockItem = ExercisePrescription | RunPrescription | TestPrescription;

export interface SessionBlock {
  id: string;
  title: string;
  kind: BlockKind;
  note?: string;
  items: BlockItem[];
  /** Superset: one set of each exercise in turn, then rest. */
  superset?: boolean;
  /** Short label shown before exercises, e.g. "A" → A1, A2. */
  label?: string;
}

export interface Session {
  id: string;
  week: number;
  /** Stable key for the weekly slot, e.g. "speed-lower". */
  slot: SlotKey;
  title: string;
  category: SessionCategory;
  intensity: Intensity;
  purpose: string;
  adaptation: string;
  /** How this session fits the current phase / 12-week plan. */
  planContext: string;
  durationMin: number;
  equipment: Equipment[];
  warmUp: WarmUpItem[];
  blocks: SessionBlock[];
  coolDown: WarmUpItem[];
  /** Any test ids this session includes. */
  testIds?: string[];
  /** Slots done together on this day (set when sessions share a day), in order. */
  parts?: SlotKey[];
  /** Set when this is an adjusted variant (reduced / recovery). */
  variantOf?: string;
  /** Intended session effort (1–10), used to compare with the athlete's rating. */
  targetRpe: [number, number];
  /** How the athlete's position changed this session, if at all. */
  positionNote?: string;
  /** Evidence register ids supporting the session design. */
  evidence: string[];
  /** Optional GAA-specific field alternative (not part of the guided workout). */
  fieldAlternative?: { title: string; description: string; qualities: string; caveat: string };
}

/** Weekly session slots (stable keys, so completions stay linked if the schedule changes). */
export type SlotKey =
  | 'speed'
  | 'speed2'
  | 'strength'
  | 'upper'
  | 'interval'
  | 'tempo'
  | 'aerobic'
  | 'plyo'
  | 'hips'
  /** Second weekly hip mobility session (Tue + Thu). */
  | 'hips2'
  | 'mas-test'
  | 'recovery'
  /** A session the player built themselves. */
  | 'custom'
  /** Off-feet bike conditioning (Ashbourne sheet). */
  | 'bike';

export interface ScheduledSession {
  session: Session;
  weekday: Weekday;
  /** Plain-English reason for where the session sits in the week. */
  scheduleNote: string;
  /** Warns when back-to-back demanding days could not be avoided. */
  scheduleWarning?: string;
  /** True when the player changed this day in the weekly planner. */
  edited?: boolean;
}

// ---------- Player's own planning ----------

/** What the player put on a day in the weekly planner. */
export type PlanChoice =
  /** A session from this week's plan, moved to this day. */
  | { kind: 'slot'; slot: SlotKey }
  /** Any session from the core library (the coach's sheets). */
  | { kind: 'core'; id: string }
  /** A MAS-based running session. */
  | { kind: 'run'; type: 'interval' | 'tempo' | 'aerobic' | 'bike' }
  /** One of the player's own sessions. */
  | { kind: 'custom'; id: string }
  | { kind: 'rest' };

/** week number → weekday (0 = Mon) → choice. Days not listed follow the plan. */
export type PlanEdits = Record<string, Record<string, PlanChoice>>;

export interface CustomExercise {
  name: string;
  sets: number;
  /** e.g. "8", "6–8", "10 each side", "30 s" */
  reps: string;
  restSec: number;
}

export interface CustomRun {
  sets: number;
  reps: number;
  /** Either a distance per rep… */
  distanceM?: number;
  /** …or a time per rep (seconds). */
  durationSec?: number;
  recoverySec: number;
  setRecoverySec: number;
  /** Optional intensity as % of MAS — FORGE turns it into a personal target. */
  percentMas?: number;
}

export interface CustomSession {
  id: string;
  name: string;
  type: 'gym' | 'run';
  exercises: CustomExercise[];
  runs: CustomRun[];
  createdAt: string;
}

export interface Phase {
  id: 'base' | 'develop' | 'intensify' | 'express';
  name: string;
  weeks: number[];
  focus: string;
  description: string;
}

export interface ProgrammeWeek {
  week: number;
  phase: Phase;
  isUnload: boolean;
  theme: string;
  /** The objective for the week, shown to the player. */
  objective: string;
  sessions: ScheduledSession[];
}

export interface Programme {
  pathway: Pathway;
  capacity: Capacity;
  /** Club days treated as fixed demanding days. */
  clubDays: Weekday[];
  /** Notes explaining structural decisions (e.g. conditioning removed because of club training). */
  structureNotes: string[];
  /** Estimated maximal aerobic speed (m/s) used for targets, if available. */
  mas: number | null;
  weeks: ProgrammeWeek[];
}

// ---------- Records ----------

export interface Completion {
  sessionId: string;
  /** The session originally scheduled, if the athlete did an adjusted variant. */
  plannedSessionId: string;
  completedAt: string;
  date: string;
  rpe: number;
  durationMin: number;
  stepsCompleted: number;
  stepsSkipped: number;
  notes: string;
  /** Recorded GPS run data, when the athlete tracked the run. */
  run?: RunRecord;
  /** Gym sets logged in this session: exercise key → kg × reps per set. */
  sets?: import('@/engine/setLog').SessionSets;
}

export interface RunRecord {
  source: 'gps';
  distanceM: number;
  activeSec: number;
  trackedSec: number;
  untrackedSec: number;
  avgPaceSecPerKm: number | null;
  splits: { km: number; sec: number }[];
  acceptedPoints: number;
  rejectedPoints: number;
  /** Fastest speed held over a few seconds (m/s internally; shown as km/h). */
  maxSpeedMps?: number;
  /** Thinned route as [latitude, longitude] pairs. */
  path?: [number, number][];
  /** Each work rep tracked against the session (run tracker). */
  reps?: RepRecord[];
  /** 1200 m time trial result, when the session had one. */
  timeTrial?: TimeTrialRecord;
}

export interface RepRecord {
  title: string;
  /** Seconds the rep took (timed reps: the rep time). */
  sec: number;
  /** GPS distance covered (null without GPS). */
  distanceM: number | null;
  /** Distance to reach (timed reps) or distance of the rep (distance reps). */
  targetM?: number;
  /** Time to beat for a distance rep. */
  targetSec?: number;
  /** Whether the target was met (null when it can't be judged). */
  hit: boolean | null;
}

export interface TimeTrialRecord {
  distanceM: number;
  /** Time for the full distance (seconds, one decimal). */
  sec: number;
  /** Time for each 200 m (seconds). */
  splitSec: number[];
  /** False when GPS dropped out during the trial — check the time. */
  reliable: boolean;
  /** True once saved as a 1200 m test result. */
  savedAsTest?: boolean;
}

export type PainLevel = 'none' | 'mild' | 'significant' | 'worsening';
export type RecentLoad = 'rest' | 'light' | 'hard' | 'match';
export type Illness = 'none' | 'minor' | 'systemic';

export interface CheckInAnswers {
  sleep: number;
  fatigue: number;
  soreness: number;
  stress: number;
  mood: number;
  readiness: number;
  pain: PainLevel;
  recentLoad: RecentLoad;
  illness: Illness;
}

export type CheckInChoice = 'planned' | 'recommended' | 'rest';

export interface CheckIn {
  date: string;
  answers: CheckInAnswers;
  createdAt: string;
  /** Planned session id at the time of check-in (if any). */
  plannedSessionId: string | null;
  recommendation: Recommendation;
  choice: CheckInChoice | null;
}

export interface TestResult {
  id: string;
  testId: string;
  date: string;
  value: number;
  notes: string;
  createdAt: string;
}

/** Persisted state of a workout in progress (survives app restarts). */
export interface ActiveWorkout {
  sessionId: string;
  plannedSessionId: string;
  startedAt: string;
  stepIndex: number;
  completedSteps: number[];
  skippedSteps: number[];
  /** Gym sets logged so far (kept if the player leaves and resumes). */
  sets?: import('@/engine/setLog').SessionSets;
}

// ---------- Wellness engine ----------

export type RecommendationLevel = 'proceed' | 'modify' | 'recovery' | 'stop';
export type AlternativeKind = 'planned' | 'reduced' | 'recovery' | 'rest';

export interface RuleResult {
  ruleId: string;
  level: RecommendationLevel;
  reason: string;
  isSafety: boolean;
}

export interface Recommendation {
  level: RecommendationLevel;
  alternative: AlternativeKind;
  headline: string;
  reasons: RuleResult[];
  safetyWarning: string | null;
  /** Whether the athlete may still choose the original planned session. */
  allowPlanned: boolean;
  /** Provisional 0–100 indicator. Undefined when a safety rule fired. */
  readinessScore?: number;
  poorIndicators: string[];
}
