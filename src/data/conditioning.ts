/**
 * Conditioning session library (A–G).
 *
 * Each entry describes WHAT a type of running session is for and HOW to do
 * it; the builder functions produce the exact prescription for a given week
 * and athlete. Aerobic intervals, repeated high-intensity efforts and true
 * repeated sprints are deliberately kept distinct.
 *
 * DEMONSTRATION CONTENT — requires review by a qualified GAA S&C coach.
 */
import type { ConditioningType, RunIntensity, RunPrescription } from '@/types';
import { distanceForTime, paceRangeFromMas } from '@/engine/targets';
import { formatPaceRange } from '@/engine/gps';

export interface LibraryEntry {
  id: ConditioningType;
  group: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';
  name: string;
  purpose: string;
  intensity: string;
  howToJudge: string;
  progression: string;
  /** How it differs from neighbouring session types. */
  distinguish: string;
  lowImpact?: string;
  evidence: string[];
}

export const LIBRARY: LibraryEntry[] = [
  {
    id: 'easy-aerobic',
    group: 'A',
    name: 'Easy aerobic builder',
    purpose:
      'Builds aerobic capacity and lets you accumulate running volume your body can tolerate. Over weeks this supports your ability to recover between hard efforts. It does not make you recover instantly from maximal sprints.',
    intensity: 'Talk test: you can speak in full sentences. Roughly 4–5/10 effort.',
    howToJudge: 'Finish feeling you could keep going. If you can’t hold a conversation, slow down or walk briefly.',
    progression: 'Add about 5 minutes per week while it still feels easy. Duration depends on your running base, not your pathway.',
    distinguish: 'Not tempo and not intervals — no part of it should feel hard.',
    lowImpact: 'Same duration on a bike, cross-trainer or in the pool.',
    evidence: ['easy-aerobic-rationale'],
  },
  {
    id: 'tempo',
    group: 'B',
    name: 'Controlled tempo',
    purpose: 'Develops aerobic fitness and running economy with more speed than easy runs but low mechanical stress.',
    intensity: 'About 70% of your top sprint speed. Smooth and repeatable, never a sprint. (Tempo is judged against sprint speed, so FORGE does not set it from your time trial.)',
    howToJudge: 'Every rep at the same pace. If the last rep is your fastest, the first ones were too slow — if it’s much slower, you started too fast.',
    progression: 'Add reps or a set; the pace stays the same.',
    distinguish: 'Tempo reps are controlled. Turning them into races removes the point of the session.',
    lowImpact: 'Bike intervals: 30 s steady-hard / 30 s easy.',
    evidence: ['tempo-practice'],
  },
  {
    id: 'aerobic-interval',
    group: 'C',
    name: 'Aerobic intervals',
    purpose: 'Longer reps that raise the pace you can sustain and build aerobic power.',
    intensity: 'Effort 7–8/10, comfortably hard (≈85–90% of MAS with a time trial).',
    howToJudge: 'Cover a similar distance on every rep. The last rep should be hard but not a fight.',
    progression: 'Add one rep, OR lengthen reps — never both in the same week.',
    distinguish: 'Sustained running at a steady pace — not sprints with rests.',
    lowImpact: 'Rowing or bike intervals of the same duration.',
    evidence: ['buchheit-laursen-2013', 'bishop-2011-rsa'],
  },
  {
    id: 'hia-interval',
    group: 'D',
    name: 'High-intensity aerobic intervals',
    purpose: 'Short, hard reps that accumulate time near your maximal aerobic speed — the engine for repeated hard running.',
    intensity: 'Effort 8–9/10 (≈100–110% of MAS with a time trial).',
    howToJudge: 'You must reach your target line on every rep. If you miss it twice in a row, end the set.',
    progression: 'Add reps per set or one set. Interval length and intensity stay the same within a format.',
    distinguish: 'Hard but not all-out — they are repeatable. True sprints come in repeated-sprint sessions.',
    evidence: ['buchheit-laursen-2013', 'bishop-2011-rsa', 'mas-percent-convention'],
  },
  {
    id: 'acceleration',
    group: 'E',
    name: 'Acceleration',
    purpose: 'Develops your first steps and ability to accelerate — winning the race to the ball or space.',
    intensity: 'Maximal intent over 10–20 m with full recovery (walk back, 60–90 s).',
    howToJudge: 'Every rep should feel fast. If you feel slower or your technique fades, stop the block.',
    progression: 'Distance rises slowly (10 → 15 → 20 m); reps stay low.',
    distinguish: 'Quality, not fitness. Short rest turns it into conditioning and ruins the speed stimulus.',
    evidence: ['bishop-2011-rsa', 'malone-2017-chronic-load'],
  },
  {
    id: 'max-speed',
    group: 'E',
    name: 'Maximal-speed exposure',
    purpose: 'Regular exposure to near-top speed, which prepares hamstrings and running mechanics for match sprints.',
    intensity: 'Build-ups at 85–95% early on; flying sprints at 95%+ later, with 2–3 minutes recovery.',
    howToJudge: 'Relaxed and fast. Any tightness means stop for the day.',
    progression: 'Build-up speed before flying sprints; the fly zone lengthens from 10 to 20 m.',
    distinguish: 'Few reps, long recovery. Not conditioning.',
    evidence: ['malone-2017-chronic-load'],
  },
  {
    id: 'change-of-direction',
    group: 'E',
    name: 'Deceleration & change of direction',
    purpose: 'Practises braking and re-accelerating under control — common in defending and contests.',
    intensity: 'Fast but controlled; full recovery.',
    howToJudge: 'Stop within 2–3 steps with knees over toes and a low, balanced position.',
    progression: 'More speed into the stop, then add a cut and re-accelerate.',
    distinguish: 'Technique work, not conditioning.',
    evidence: ['suchomel-2016-strength'],
  },
  {
    id: 'repeated-effort',
    group: 'F',
    name: 'Repeated high-intensity efforts',
    purpose: 'Game-like efforts (getting up, accelerating, going again) with short recoveries.',
    intensity: 'Near-maximal effort over 20–30 m with 25–30 s recovery.',
    howToJudge: 'Starts stay sharp. End the set if you slow noticeably.',
    progression: 'Add a set, or later shorten recovery — never both.',
    distinguish: 'Efforts include game-like starts and slightly longer recovery than true repeated sprints.',
    evidence: ['bishop-2011-rsa'],
  },
  {
    id: 'repeated-sprint',
    group: 'F',
    name: 'Repeated sprints',
    purpose: 'True repeated-sprint ability: maximal sprints with very short recovery.',
    intensity: 'Maximal 30 m sprints starting every 25 s.',
    howToJudge: 'A large drop-off from your first sprint means end the set; quality matters more than finishing.',
    progression: 'Only prescribed after weeks of sprint exposure and intervals, and only to athletes ready for it.',
    distinguish: 'All-out sprints, short recovery. Very demanding — not for athletes whose running tolerance is unknown.',
    evidence: ['bishop-2011-rsa'],
  },
  {
    id: 'gk-explosive',
    group: 'F',
    name: 'Goalkeeper explosive conditioning',
    purpose: 'Repeated short explosive actions — lateral push-offs, short sprints, get-ups.',
    intensity: 'Maximal intent, 4–6 s per effort, 20–30 s recovery.',
    howToJudge: 'Every push-off sharp and balanced.',
    progression: 'Add a set; recovery stays the same.',
    distinguish: 'Short and explosive — not long running.',
    evidence: ['no-gaa-goalkeeper-data'],
  },
  {
    id: 'gaa-field',
    group: 'G',
    name: 'Optional GAA-specific field conditioning',
    purpose: 'Combines conditioning with ball skills and decisions when you can train with others.',
    intensity: 'Varies with pitch size, numbers and rules.',
    howToJudge: 'Keep work and rest periods honest; track effort with your session rating.',
    progression: 'Change pitch size, numbers or work time — one at a time.',
    distinguish: 'Small pitches may give little high-speed running, so planned speed work is kept separately.',
    evidence: ['ssg-caveat'],
  },
];

export const LIBRARY_BY_ID = Object.fromEntries(LIBRARY.map((l) => [l.id, l])) as Record<ConditioningType, LibraryEntry>;

// ---------- Builders ----------

export const EFFORT = {
  easy: 'Effort 4–5/10 · talk test: full sentences',
  tempo: 'Effort 6–7/10 · smooth, ~70% of top speed — never a sprint',
  aerobic: 'Effort 7–8/10 · comfortably hard, a few words at a time',
  hia: 'Effort 8–9/10 · hard but repeatable — hit the same line each rep',
  accel: 'Maximal intent · full recovery between reps',
  build: 'Build to 85–95% · relaxed, smooth',
  fly: 'Fast and relaxed (95%+) · full recovery',
  decel: 'Fast in, controlled stop · full recovery',
  repeated: 'Near-maximal each effort · end the set if you slow noticeably',
  rsa: 'Maximal sprints · a big drop-off means end the set',
} as const;

const base = (r: Omit<RunPrescription, 'type'>): RunPrescription => ({ type: 'run', ...r });

export function easyAerobic(minutes: number): RunPrescription {
  return base({
    name: `${minutes}-minute easy run`,
    intensity: 'easy',
    libraryId: 'easy-aerobic',
    sets: 1,
    repsPerSet: 1,
    durationSec: minutes * 60,
    recoverySec: 0,
    recoveryType: 'walk',
    setRecoverySec: 0,
    effortTarget: EFFORT.easy,
    description: 'Continuous easy running on grass or trails. Walk briefly whenever you can’t talk comfortably.',
    cues: ['Conversational pace throughout', 'Soft surfaces where possible', 'Finish feeling you could do more'],
    progression: LIBRARY_BY_ID['easy-aerobic'].progression,
    regression: 'Run/walk: 4 min run, 1 min walk.',
    totalVolume: `${minutes} minutes`,
    completionCriteria: 'Talk test passed for the whole run.',
    lowImpactAlternative: LIBRARY_BY_ID['easy-aerobic'].lowImpact,
  });
}

export function tempo(sets: number, reps: number): RunPrescription {
  return base({
    name: '100 m tempo',
    intensity: 'tempo',
    libraryId: 'tempo',
    sets,
    repsPerSet: reps,
    distanceM: 100,
    recoverySec: 45,
    recoveryType: 'walk',
    setRecoverySec: 120,
    effortTarget: EFFORT.tempo,
    description: 'Run 100 m, walk about 50 m (≈45 s), repeat. Two minutes’ walk between sets.',
    cues: ['Same pace every rep', 'Relaxed shoulders and face', 'Walk the recovery — don’t stand still'],
    progression: LIBRARY_BY_ID.tempo.progression,
    regression: 'Drop one set, or walk 60 s between reps.',
    totalVolume: `${sets * reps * 100} m of tempo running`,
    completionCriteria: 'All reps within a couple of seconds of each other; none flat-out.',
    lowImpactAlternative: LIBRARY_BY_ID.tempo.lowImpact,
  });
}

export function aerobicInterval(reps: number, durationSec: number, mas: number | null): RunPrescription {
  const min = durationSec / 60;
  return base({
    name: `${min}-minute aerobic intervals`,
    intensity: 'threshold',
    libraryId: 'aerobic-interval',
    sets: 1,
    repsPerSet: reps,
    durationSec,
    recoverySec: 90,
    recoveryType: 'jog',
    setRecoverySec: 0,
    effortTarget: EFFORT.aerobic,
    description: 'Steady running on grass or a track with a 90 s easy jog between reps. Mark where each rep ends.',
    cues: ['Even pace — don’t go out too fast', 'Controlled breathing', 'Similar distance every rep'],
    progression: LIBRARY_BY_ID['aerobic-interval'].progression,
    regression: 'Remove one rep or extend the jog to 2 minutes.',
    target: mas ? `${distanceForTime(mas, durationSec, 0.85, 0.9)} (${formatPaceRange(paceRangeFromMas(mas, 0.85, 0.9))})` : undefined,
    targetPace: mas ? paceRangeFromMas(mas, 0.85, 0.9) : undefined,
    totalVolume: `${reps * min} minutes of interval running`,
    completionCriteria: 'Last rep within about 5% of the first rep’s distance.',
    lowImpactAlternative: LIBRARY_BY_ID['aerobic-interval'].lowImpact,
  });
}

export function hiaInterval(sets: number, reps: number, onSec: 15 | 30, mas: number | null): RunPrescription {
  const pct: [number, number] = onSec === 15 ? [1.05, 1.1] : [1.0, 1.05];
  return base({
    name: `${onSec} s on / ${onSec} s off`,
    intensity: 'high-intensity',
    libraryId: 'hia-interval',
    sets,
    repsPerSet: reps,
    durationSec: onSec,
    recoverySec: onSec,
    recoveryType: onSec === 15 ? 'standing' : 'walk',
    setRecoverySec: 180,
    effortTarget: EFFORT.hia,
    description: `Run hard for ${onSec} s to your target line, recover ${onSec} s, go again. Three minutes easy between sets.`,
    cues: ['Reach the same line every rep', 'Go the moment recovery ends', 'Breathe out hard during recovery'],
    progression: LIBRARY_BY_ID['hia-interval'].progression,
    regression: 'Shorten the target distance by 5 m or remove a set.',
    target: mas ? `${distanceForTime(mas, onSec, pct[0], pct[1])} (${formatPaceRange(paceRangeFromMas(mas, pct[0], pct[1]))})` : undefined,
    targetPace: mas ? paceRangeFromMas(mas, pct[0], pct[1]) : undefined,
    totalVolume: `${(sets * reps * onSec) / 60} minutes of hard running`,
    completionCriteria: 'Target line reached on every rep. Missing it twice in a row ends the set.',
  });
}

export function acceleration(reps: number, distanceM: number): RunPrescription {
  return base({
    name: `${distanceM} m acceleration`,
    intensity: 'acceleration',
    libraryId: 'acceleration',
    sets: 1,
    repsPerSet: reps,
    distanceM,
    recoverySec: distanceM >= 20 ? 90 : 60,
    recoveryType: 'walk-back',
    setRecoverySec: 0,
    effortTarget: EFFORT.accel,
    description: 'Vary the start: split stance, side-on, from a jog, from lying.',
    cues: ['Push the ground back, not down', 'Strong arm drive; lean from the ankles', 'Walk back slowly'],
    progression: LIBRARY_BY_ID.acceleration.progression,
    regression: 'Fewer reps; 10 m only if you feel tight.',
    totalVolume: `${reps * distanceM} m of sprinting`,
    completionCriteria: 'Every rep fast. Stop the block if you feel slower or your technique fades.',
  });
}

export function buildUps(reps: number, distanceM: number): RunPrescription {
  return base({
    name: `${distanceM} m build-ups`,
    intensity: 'max-speed',
    libraryId: 'max-speed',
    sets: 1,
    repsPerSet: reps,
    distanceM,
    recoverySec: 120,
    recoveryType: 'walk-back',
    setRecoverySec: 0,
    effortTarget: EFFORT.build,
    description: 'Gradually build over the first half, hold a smooth 85–95% through the second half, ease down.',
    cues: ['Tall posture', 'Relaxed face and shoulders', 'Feet land under the hips'],
    progression: LIBRARY_BY_ID['max-speed'].progression,
    regression: 'Hold 80–85% instead.',
    totalVolume: `${reps * distanceM} m`,
    completionCriteria: 'Smooth, relaxed and fast with no tightness.',
  });
}

export function flying(reps: number, buildM: number, flyM: number): RunPrescription {
  return base({
    name: `${buildM} m build + ${flyM} m fly`,
    intensity: 'max-speed',
    libraryId: 'max-speed',
    sets: 1,
    repsPerSet: reps,
    distanceM: buildM + flyM,
    recoverySec: 180,
    recoveryType: 'walk-back',
    setRecoverySec: 0,
    effortTarget: EFFORT.fly,
    description: `Build over ${buildM} m, hold top speed through the ${flyM} m zone, then ease down.`,
    cues: ['Run “on top” of the ground', 'Knees up, feet under the hips', 'Stay relaxed at top speed'],
    progression: LIBRARY_BY_ID['max-speed'].progression,
    regression: 'Shorten the fly zone or swap for build-ups.',
    totalVolume: `${reps * (buildM + flyM)} m`,
    completionCriteria: 'Stop the block at any tightness or if you feel slower.',
  });
}

export function deceleration(reps: number): RunPrescription {
  return base({
    name: '10 m accelerate + stop',
    intensity: 'acceleration',
    libraryId: 'change-of-direction',
    sets: 1,
    repsPerSet: reps,
    distanceM: 10,
    recoverySec: 60,
    recoveryType: 'walk-back',
    setRecoverySec: 0,
    effortTarget: EFFORT.decel,
    description: 'Accelerate 10 m, stop within 3 steps in a low athletic stance, hold 2 s. Add a cut and 5 m re-acceleration from week 4.',
    cues: ['Lower your hips as you brake', 'Short, quick braking steps', 'Knees track over toes'],
    progression: LIBRARY_BY_ID['change-of-direction'].progression,
    regression: 'Slower entry speed.',
    totalVolume: `${reps} stops`,
    completionCriteria: 'Balanced, controlled stops on every rep.',
  });
}

export function repeatedEffort(sets: number, reps: number, recoverySec: number): RunPrescription {
  return base({
    name: '25 m repeated efforts',
    intensity: 'repeated-effort',
    libraryId: 'repeated-effort',
    sets,
    repsPerSet: reps,
    distanceM: 25,
    recoverySec,
    recoveryType: 'jog',
    setRecoverySec: 240,
    effortTarget: EFFORT.repeated,
    description: 'Start each rep from a game-like position: get up from lying, after a 5 m shuffle, after a press-up, from a jog. Sprint 25 m, jog back.',
    cues: ['Explode off the ground', 'Run through the line', 'Be ready before the recovery ends'],
    progression: LIBRARY_BY_ID['repeated-effort'].progression,
    regression: 'Recovery to 40 s or remove one set.',
    totalVolume: `${sets * reps} efforts (${sets * reps * 25} m)`,
    completionCriteria: 'Starts stay sharp. End a set if you clearly slow down.',
  });
}

export function repeatedSprint(sets: number): RunPrescription {
  return base({
    name: '6 × 30 m repeated sprints',
    intensity: 'repeated-effort',
    libraryId: 'repeated-sprint',
    sets,
    repsPerSet: 6,
    distanceM: 30,
    recoverySec: 20,
    recoveryType: 'jog',
    setRecoverySec: 300,
    effortTarget: EFFORT.rsa,
    description: 'Maximal 30 m sprint starting every 25 s (≈20 s to jog back). Five minutes easy between sets.',
    cues: ['All-out from the first step', 'Jog back immediately', 'Same start position each rep'],
    progression: LIBRARY_BY_ID['repeated-sprint'].progression,
    regression: 'Switch to repeated efforts with 30 s recovery.',
    totalVolume: `${sets * 6} maximal sprints (${sets * 180} m)`,
    completionCriteria: 'If a sprint is clearly much slower than your first, end the set.',
  });
}

export function goalkeeperExplosive(sets: number, reps: number): RunPrescription {
  return base({
    name: 'Push-off + 5 m sprint',
    intensity: 'repeated-effort',
    libraryId: 'gk-explosive',
    sets,
    repsPerSet: reps,
    distanceM: 5,
    recoverySec: 25,
    recoveryType: 'walk-back',
    setRecoverySec: 180,
    effortTarget: EFFORT.accel,
    description: 'From a set position: two quick lateral shuffles, explosive push-off to one side, sprint 5 m. Alternate sides; include a get-up from the ground every third rep.',
    cues: ['Low, balanced set position', 'Explosive first push', 'Recover your stance quickly'],
    progression: LIBRARY_BY_ID['gk-explosive'].progression,
    regression: 'Longer recovery (40 s).',
    totalVolume: `${sets * reps} explosive efforts`,
    completionCriteria: 'Every push-off sharp; stop if movement quality drops.',
  });
}

/** Optional GAA field alternatives for each conditioning type. */
export const FIELD_ALTERNATIVES: Partial<Record<ConditioningType, { title: string; description: string; qualities: string; caveat: string }>> = {
  tempo: {
    title: 'Kick-pass tempo (in pairs)',
    description: 'Run 80–100 m at tempo pace exchanging hand- or kick-passes (hurlers: striking on the move), walk back. Same reps and rest as the planned tempo.',
    qualities: 'Aerobic base and skill under light fatigue.',
    caveat: 'Keep the pace controlled — skill pressure tends to push players into racing.',
  },
  'aerobic-interval': {
    title: 'Possession game, large pitch',
    description: '6v6 on roughly half a pitch: 4 × 4 min with 2 min rest. Overload a team if numbers are uneven.',
    qualities: 'Aerobic power with decision-making.',
    caveat: 'Intensity depends on numbers and rules; it is less controllable than planned intervals.',
  },
  'hia-interval': {
    title: 'Small-sided game',
    description: '4v4 in about 40 × 30 m: 4–6 × 3 min with 2 min rest.',
    qualities: 'High aerobic demand, accelerations, decelerations, contests.',
    caveat: 'Small pitches give little high-speed running. Keep your speed session in the plan.',
  },
  'repeated-effort': {
    title: 'Breaking-ball contests',
    description: 'In pairs: contest a ball fed 20–25 m away, win it, carry 10 m, jog back. 3 sets × 6, 25 s between reps, 4 min between sets.',
    qualities: 'Repeated efforts with contact and skill.',
    caveat: 'Control the contact level in the off-season.',
  },
  'repeated-sprint': {
    title: 'Repeated-sprint possession',
    description: 'Ball fed for a 30 m chase every 25 s, 6 reps per set, 2–3 sets.',
    qualities: 'Repeated sprinting with a game cue.',
    caveat: 'Only for players already doing repeated-sprint sets.',
  },
};

export const RUN_INTENSITY_LABEL: Record<RunIntensity, string> = {
  easy: 'Easy aerobic',
  tempo: 'Controlled tempo',
  threshold: 'Aerobic interval',
  'high-intensity': 'High-intensity interval',
  acceleration: 'Acceleration',
  'max-speed': 'Max-speed exposure',
  'repeated-effort': 'Repeated effort',
};

