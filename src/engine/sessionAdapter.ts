/**
 * Turns week-plan items (the player's core sessions and MAS running) into the
 * app's Session format, so the guided workout, GPS run tracking, check-in
 * adjustments and progress history all work unchanged.
 */
import { SLOT_LOAD } from '@/data/slotLabels';
import { TESTS_BY_ID } from '@/data/tests';
import type {
  Equipment,
  ExercisePrescription,
  Limitation,
  RunPrescription,
  Session,
  SessionBlock,
  SessionCategory,
  SlotKey,
  TestPrescription,
  WarmUpItem,
} from '@/types';
import type { CoreSession, Exercise, ExerciseGroup, RunSession, RunSet } from '@/types/core';
import { isBodyweight, isMedBall, overloadSuggestion, repRange, testedStartKg, type LiftMaxes } from './overload';
import type { LogSpec } from './setLog';
import { formatPace } from './running';
import type { PlanItem } from './weekPlan';

export interface AdaptContext {
  week: number;
  phaseName: string;
  theme: string;
  positionTitle: string;
  positionWhy: string;
  /** Latest tested 3RMs, for kg suggestions. */
  maxes?: LiftMaxes;
}

// ---------- Helpers ----------

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Equipment named in an exercise, for the session summary. */
export function inferEquipment(name: string): Equipment[] {
  const n = name.toLowerCase();
  const out: Equipment[] = [];
  if (/barbell|smith|front squat|bench press|clean/.test(n)) out.push('barbell');
  if (/trap bar/.test(n)) out.push('trap-bar');
  if (/dumbbell/.test(n)) out.push('dumbbells');
  if (/band|banded/.test(n)) out.push('bands');
  if (/cable|rope/.test(n)) out.push('cable');
  if (/med ball|medicine ball|medball/.test(n)) out.push('medicine-ball');
  if (/chin|bar hang|pull-up/.test(n)) out.push('pull-up-bar');
  if (/box|depth|incline|bench/.test(n) && !out.includes('barbell')) out.push('bench');
  if (/landmine/.test(n)) out.push('barbell');
  return [...new Set(out)];
}

function bodyAreas(e: Exercise): Limitation[] {
  const out = new Set<Limitation>();
  for (const t of e.tags) {
    if (t === 'hamstring' || t === 'max-velocity' || t === 'acceleration') out.add('hamstring');
    if (t === 'adductor' || t === 'lateral' || t === 'change-of-direction') out.add('groin');
    if (t === 'calf' || t === 'plyometric') out.add('ankle');
    if (t === 'hinge') out.add('lower-back');
    if (t === 'squat' || t === 'single-leg') out.add('knee');
    if (t === 'upper-push' || t === 'upper-pull') out.add('shoulder');
  }
  return [...out];
}

function effortFor(e: Exercise, kind: ExerciseGroup['kind']): string {
  const has = (t: string) => e.tags.includes(t as never);
  let effort: string;
  if (kind === 'warmup' || has('mobility') || has('activation')) effort = 'Controlled · smooth, quality movement';
  else if (has('testing')) effort = 'Work up to a true 3-rep max with clean technique — stop if form breaks';
  else if (has('acceleration') || has('max-velocity')) effort = 'Maximal intent · full recovery between reps — stop if you slow down';
  else if (has('isometric')) effort = 'Maximal push and hold · breathe steadily';
  else if (has('plyometric') || has('power')) effort = 'Fast and explosive · quiet landings, quality over quantity';
  else if (/heavy/.test(e.reps)) effort = 'Heavy · 1–2 reps in reserve, never to failure';
  else effort = 'Strong, controlled reps · 2–3 reps in reserve';
  const notes = [e.notes, e.assumed ? 'Not readable on the sheet — check with your coach' : undefined].filter(Boolean);
  return notes.length ? `${effort}. ${notes.join('. ')}` : effort;
}

/** Timed holds like "30 s hold" or "10 s push each side" get a countdown in the workout. */
function holdFor(reps: string): { holdSec?: number; perSide?: boolean } {
  const m = /^(\d+)(?:–\d+)?\s*s\b/.exec(reps.trim());
  if (!m || /×/.test(reps)) return {};
  return { holdSec: Number(m[1]), perSide: /each side/.test(reps) };
}

/** Gym exercises get kg × reps boxes; jumps, throws, holds and drills don't. */
function logSpecFor(e: Exercise, suggestion: string | undefined, week: number, maxes: LiftMaxes): LogSpec | undefined {
  if (!suggestion) return undefined;
  const bodyweight = isBodyweight(e);
  const jumpOrThrow = (e.tags.includes('plyometric') || e.tags.includes('power')) && (bodyweight || isMedBall(e) || /jump|bound|hop|switch/i.test(e.name) && !/dumbbell|trap bar|barbell/i.test(e.name));
  if (jumpOrThrow) return undefined;
  const range = repRange(e.reps);
  return {
    key: slug(e.name),
    repRange: range,
    increment: /dumbbell|kettlebell|hammer|curl/i.test(e.name) ? 2 : 2.5,
    bodyweight,
    startKg: range ? testedStartKg(e.name, maxes, range[0], week) : null,
  };
}

function exerciseItem(e: Exercise, g: ExerciseGroup, week = 0, maxes: LiftMaxes = {}): ExercisePrescription {
  const suggestion = week > 0 ? overloadSuggestion(e, g.kind, week, maxes) : undefined;
  // With a weekly suggestion, it already states the effort; keep only the sheet's own notes so they don't conflict.
  const sheetNotes = [e.notes, e.assumed ? 'Not readable on the sheet — check with your coach' : undefined].filter(Boolean).join('. ');
  const defaultRest = g.kind === 'warmup' ? 15 : g.kind === 'superset' ? 20 : g.kind === 'test' ? 180 : 90;
  return {
    type: 'exercise',
    exerciseId: slug(e.name),
    name: e.name,
    sets: e.sets,
    reps: e.reps,
    ...holdFor(e.reps),
    restSec: e.restSec ?? defaultRest,
    effort: suggestion ? sheetNotes : effortFor(e, g.kind),
    cues: [],
    progression: g.kind === 'warmup' ? 'Keep the same; quality first.' : 'Add a little load or a rep when every set feels controlled.',
    regression: 'Reduce the load or range, or take an extra 30 s rest.',
    equipment: inferEquipment(e.name),
    bodyAreas: bodyAreas(e),
    suggestion,
    log: week > 0 ? logSpecFor(e, suggestion, week, maxes) : undefined,
  };
}

const TEST_BY_EXERCISE: Record<string, string> = {
  'Barbell front squat': 'front-squat-3rm',
  'Barbell bench press': 'bench-3rm',
  'Trap bar deadlift': 'trap-bar-3rm',
  'Weighted chin-up': 'weighted-chin-up-3rm',
};

function testItem(testId: string, optional = false): TestPrescription {
  const t = TESTS_BY_ID[testId];
  return { type: 'test', testId, name: t.name, optional, instructions: t.protocol };
}

function groupBlock(g: ExerciseGroup, week = 0, maxes: LiftMaxes = {}): SessionBlock {
  if (g.kind === 'test') {
    const items = g.exercises.map((e) => (TEST_BY_EXERCISE[e.name] ? testItem(TEST_BY_EXERCISE[e.name]) : exerciseItem(e, g)));
    return { id: `g-${slug(g.label)}`, title: g.title, kind: 'test', items, note: 'Build up over 3–4 lighter sets; take 3+ minutes between heavy attempts.' };
  }
  const kind: SessionBlock['kind'] =
    g.kind === 'warmup'
      ? 'mobility'
      : g.exercises.some((e) => e.tags.includes('acceleration') || e.tags.includes('max-velocity'))
        ? 'speed'
        : g.exercises.some((e) => e.tags.includes('plyometric') || e.tags.includes('power'))
          ? 'power'
          : 'strength';
  const superset = g.kind === 'superset' && g.exercises.length > 1;
  const maxRest = Math.max(60, ...g.exercises.map((e) => e.restSec ?? 0));
  return {
    id: `g-${slug(g.label)}`,
    title: g.label === 'Warm-up' ? 'Warm-up' : g.title,
    kind,
    label: g.label === 'Warm-up' ? undefined : g.label,
    superset,
    note: superset ? `Superset: one set of each exercise in turn, then rest about ${Math.round(maxRest / 15) * 15 || 60} s.` : undefined,
    items: g.exercises.map((e) => exerciseItem(e, g, week, maxes)),
  };
}

// ---------- Running ----------

/** Running warm-up: a checklist with no timers — tick each one off as you do it. */
export const RUN_WARMUP: WarmUpItem[] = [
  { name: 'Warm-up flow', detail: '1 round of your usual warm-up flow, gradually raising the pace.' },
  { name: 'A-march', detail: '2 × 20 m' },
  { name: 'A-skip', detail: '2 × 20 m' },
  { name: 'High knees', detail: '2 × 20 m' },
  { name: 'Build-ups', detail: '3 × 40 m at about 60%, 75% and 90% — walk back between' },
];
export const STRETCH: WarmUpItem[] = [{ name: 'Walk & stretch', detail: 'Walk 2 minutes, then hip flexors, hamstrings, calves, adductors — 30 s each.', durationSec: 240 }];

function runItem(run: RunSession, set: RunSet, isLast: boolean): RunPrescription {
  const pace = set.distanceM / set.onSec; // m/s, internal only
  const paceSec = 1000 / pace;
  return {
    type: 'run',
    name: `${set.label}: ${set.onSec} s on / ${set.offSec} s off`,
    intensity: run.type === 'interval' ? 'high-intensity' : run.type === 'tempo' ? 'tempo' : 'threshold',
    libraryId: run.type === 'interval' ? 'hia-interval' : run.type === 'tempo' ? 'tempo' : 'aerobic-interval',
    sets: 1,
    repsPerSet: set.reps,
    durationSec: set.onSec,
    recoverySec: set.offSec,
    recoveryType: run.type === 'interval' ? 'standing' : 'walk',
    setRecoverySec: 0,
    restAfterSec: isLast ? undefined : set.restAfterSec || undefined,
    effortTarget: run.effort,
    description: `${set.percent}% of your ${set.basis === 'MAS' ? 'MAS' : 'max speed'}.${set.note ? ` ${set.note}.` : ''}`,
    cues: run.type === 'tempo' ? ['Relaxed, tall, front-side running', 'First rep as easy as the last'] : ['Mark your target line', 'Go the moment the recovery ends'],
    progression: run.progressionNote,
    regression: 'Shorten each rep by 5 m, or leave out the last set.',
    target: `Cover ${set.distanceM} m each rep (${formatPace(pace)})`,
    targetPace: { fastSecPerKm: Math.round(paceSec * 0.97), slowSecPerKm: Math.round(paceSec * 1.03) },
    targetDistanceM: set.distanceM,
    totalVolume: `${set.reps} × ${set.distanceM} m`,
    completionCriteria: run.type === 'tempo' ? 'Every rep relaxed and on distance.' : 'Every rep reaches the target distance.',
  };
}

function runBlocks(run: RunSession): SessionBlock[] {
  const items: RunPrescription[] = run.sets.map((s, i) => runItem(run, s, i === run.sets.length - 1 && !run.steadyState));
  if (run.steadyState) {
    items.push({
      type: 'run',
      name: `Steady-state run (${run.steadyState.minutes[0]}–${run.steadyState.minutes[1]} min)`,
      intensity: 'easy',
      libraryId: 'easy-aerobic',
      sets: 1,
      repsPerSet: 1,
      durationSec: run.steadyState.minutes[0] * 60,
      recoverySec: 0,
      recoveryType: 'walk',
      setRecoverySec: 0,
      effortTarget: run.steadyState.effort,
      description: 'Continuous running straight after the tempo sets.',
      cues: ['Conversational pace', 'Keep it smooth'],
      progression: 'Stays the same.',
      regression: 'Shorten to 6 minutes.',
    });
  }
  return [{ id: 'run', title: run.title, kind: 'conditioning', items, note: run.purpose }];
}

// ---------- Session ----------

const CATEGORY: Record<CoreSession['category'], SessionCategory> = {
  speed: 'speed',
  gym: 'gym',
  plyometric: 'plyometric',
  primer: 'primer',
  testing: 'testing',
  pitch: 'pitch',
};

const TARGET_RPE: Record<SlotKey, [number, number]> = {
  speed: [6, 8],
  speed2: [6, 8],
  strength: [7, 8],
  upper: [6, 8],
  plyo: [6, 7],
  hips: [3, 5],
  hips2: [3, 5],
  interval: [8, 9],
  tempo: [5, 6],
  aerobic: [6, 7],
  'mas-test': [9, 10],
  recovery: [2, 3],
  custom: [6, 8],
  bike: [7, 8],
};

const EVIDENCE: Record<SlotKey, string[]> = {
  speed: ['coach-sessions', 'malone-2017-chronic-load', 'bishop-2011-rsa'],
  speed2: ['coach-sessions', 'malone-2017-chronic-load'],
  strength: ['coach-sessions', 'suchomel-2016-strength'],
  upper: ['coach-sessions', 'suchomel-2016-strength'],
  plyo: ['coach-sessions', 'plyometric-team-sport'],
  hips: ['coach-sessions', 'haroy-2019-copenhagen'],
  hips2: ['coach-sessions', 'haroy-2019-copenhagen'],
  interval: ['mas-1200-method', 'buchheit-laursen-2013', 'bishop-2011-rsa'],
  tempo: ['tempo-practice'],
  aerobic: ['mas-1200-method', 'buchheit-laursen-2013'],
  'mas-test': ['mas-1200-method'],
  recovery: ['easy-aerobic-rationale'],
  custom: [],
  bike: ['off-feet-bike', 'buchheit-laursen-2013'],
};

export function planItemToSession(item: PlanItem, ctx: AdaptContext): Session {
  const base = {
    id: `w${ctx.week}-${item.key}`,
    week: ctx.week,
    slot: item.key,
    intensity: SLOT_LOAD[item.key],
    planContext: `Week ${ctx.week} · ${ctx.phaseName}. ${ctx.theme}`,
    targetRpe: TARGET_RPE[item.key],
    evidence: EVIDENCE[item.key],
    durationMin: item.minutes,
  };
  const shortened = item.changes.length ? ` Shortened to save time: ${item.changes.join('; ')}.` : '';

  if (item.kind === 'mas-test') {
    return {
      ...base,
      title: item.title,
      category: 'testing',
      purpose: item.instructions[0],
      adaptation: 'Your 1200 m time sets your MAS, which tailors every interval and aerobic capacity distance in the plan.',
      equipment: [],
      warmUp: RUN_WARMUP,
      blocks: [{ id: 'test', title: '1200 m Time Trial', kind: 'test', items: [testItem('time-trial-1200')], note: item.instructions.slice(1).join(' ') }],
      coolDown: STRETCH,
      testIds: ['time-trial-1200'],
    };
  }
  if (item.kind === 'run') {
    const r = item.run;
    return {
      ...base,
      title: r.title,
      category: r.type === 'interval' ? 'interval' : r.type === 'tempo' ? 'tempo' : 'aerobic-capacity',
      purpose: r.purpose,
      adaptation: `Distances are set from ${r.type === 'tempo' ? 'your max sprint speed (70%)' : 'your MAS'}. ${r.progressionNote}${shortened}`,
      equipment: [],
      warmUp: RUN_WARMUP,
      blocks: runBlocks(r),
      coolDown: STRETCH,
    };
  }
  const s = item.session;
  const hasPosition = s.groups.some((g) => g.label === 'P');
  const blocks = s.groups.map((g) => groupBlock(g, ctx.week, ctx.maxes));
  const tests = blocks.flatMap((b) => b.items.flatMap((i) => (i.type === 'test' ? [i.testId] : [])));
  return {
    ...base,
    title: s.title,
    category: item.key === 'hips' || item.key === 'hips2' ? 'mobility' : CATEGORY[s.category],
    purpose: s.purpose,
    adaptation: item.key === 'custom' ? 'Built by you.' : `From your session sheets (${s.source}).${shortened}`,
    equipment: [...new Set(blocks.flatMap((b) => b.items.flatMap((i) => (i.type === 'exercise' ? i.equipment : []))))],
    warmUp: [],
    blocks,
    coolDown: STRETCH,
    testIds: tests.length ? tests : undefined,
    positionNote: hasPosition ? `${ctx.positionTitle}. ${ctx.positionWhy}` : undefined,
  };
}

/** Low-load recovery option offered by the daily check-in. */
export function recoverySession(week: number, id: string, variantOf?: string): Session {
  const mobility: ExerciseGroup = {
    label: 'A',
    kind: 'superset',
    title: 'Mobility',
    exercises: [
      { name: '90/90 sidelying scissor slides', sets: 1, reps: '10 each side', tags: ['mobility'] },
      { name: 'Pelvic tilts', sets: 1, reps: '10–15', tags: ['mobility'] },
      { name: 'Side-lying hip rollovers', sets: 1, reps: '10 each side', tags: ['mobility'] },
      { name: 'Banded deadbug', sets: 1, reps: '8 each side', tags: ['trunk'] },
    ],
  };
  return {
    id,
    week,
    slot: 'recovery',
    title: 'Recovery & Mobility',
    category: 'recovery',
    intensity: 'low',
    purpose: 'Promote recovery and keep your range of movement without adding training stress.',
    adaptation: 'Light movement and mobility from your own session library.',
    planContext: `Week ${week} · recovery option`,
    durationMin: 25,
    equipment: ['bands'],
    warmUp: [],
    blocks: [
      {
        id: 'easy',
        title: 'Easy Movement',
        kind: 'aerobic',
        items: [
          {
            type: 'run',
            name: 'Easy bike, swim or walk',
            intensity: 'easy',
            libraryId: 'easy-aerobic',
            gpsSuitable: false,
            sets: 1,
            repsPerSet: 1,
            durationSec: 15 * 60,
            recoverySec: 0,
            recoveryType: 'walk',
            setRecoverySec: 0,
            effortTarget: 'Very easy — nose breathing',
            description: 'Finish feeling better than when you started.',
            cues: ['No running if your legs are sore'],
            progression: 'Not progressed.',
            regression: 'Shorter duration.',
          },
        ],
      },
      groupBlock(mobility),
    ],
    coolDown: [{ name: 'Breathing', detail: 'Lie on your back, feet up. Slow breathing: 4 s in, 6 s out.', durationSec: 180 }],
    targetRpe: [2, 3],
    evidence: ['easy-aerobic-rationale'],
    variantOf,
  };
}
