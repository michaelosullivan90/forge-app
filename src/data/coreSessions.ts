/**
 * FORGE core session library.
 *
 * Transcribed from the player's supplied session sheets (screenshots, Dec 2026).
 * Exercises, sets, reps and rests are as written on the sheets. Where a sheet
 * did not show supersets, FORGE grouped exercises into Warm-up and Supersets
 * A/B/C/D in the listed order, pairing exercises that don't compete. Anything
 * not readable on a sheet is marked `assumed: true`.
 *
 * es = each side.
 */
import type { CoreSession, Exercise, MovementTag } from '@/types/core';

const ex = (name: string, sets: number, reps: string, tags: MovementTag[], extra: Partial<Exercise> = {}): Exercise => ({
  name,
  sets,
  reps,
  tags,
  ...extra,
});

const WARMUP_FLOW = ex('Warm-up flow', 1, '1 round', ['mobility', 'activation']);
const SCISSOR_SLIDES = (sets: number, reps: string) => ex('90/90 sidelying scissor slides', sets, reps, ['mobility', 'adductor']);

export const CORE_SESSIONS: CoreSession[] = [
  {
    id: 'upper-body-pump',
    title: 'Upper Body Pump',
    category: 'gym',
    purpose: 'Upper-body strength and size for contact and contesting, with rotational power and shoulder/grip robustness.',
    source: 'Session 1 — Upper Body Pump sheet',
    groups: [
      { label: 'Warm-up', kind: 'warmup', title: 'Warm-up', exercises: [WARMUP_FLOW] },
      {
        label: 'A',
        kind: 'superset',
        title: 'Superset A — power + press',
        exercises: [
          ex('Medicine ball oblique throw', 2, '8 each side', ['rotation', 'power']),
          ex('Barbell bench press', 3, '6–8', ['upper-push'], { notes: '3-second lowering, drive up fast' }),
          ex('Explosive push-ups', 3, '5', ['upper-push', 'power']),
        ],
      },
      {
        label: 'B',
        kind: 'superset',
        title: 'Superset B — press + pull',
        exercises: [
          ex('Dumbbell seated shoulder press', 3, '8–12', ['upper-push']),
          ex('Incline dumbbell row', 3, '8–12', ['upper-pull']),
        ],
      },
      {
        label: 'C',
        kind: 'superset',
        title: 'Superset C — arms & upper back',
        accessory: true,
        exercises: [
          ex('Dumbbell incline bench back fly', 3, '10–12', ['upper-pull']),
          ex('Dual rope tricep extension', 3, '10–12', ['arms']),
          ex('Seated alternating hammer curls', 3, '12–15 each side', ['arms', 'grip']),
        ],
      },
      {
        label: 'D',
        kind: 'superset',
        title: 'Superset D — shoulder & grip',
        accessory: true,
        exercises: [
          ex('Single-arm bar hang with box assist', 2, '30 s each side', ['grip', 'mobility']),
          ex('Single-arm downward dog', 2, '6 each side', ['mobility', 'upper-push']),
        ],
      },
    ],
  },
  {
    id: 'testing-day',
    title: 'Testing Day (3RM)',
    category: 'testing',
    purpose: 'Measure strength with a 3-rep max on the four main lifts. Only test with good technique and a spotter.',
    source: 'Session 2 — Testing Day sheet',
    groups: [
      {
        label: 'Warm-up',
        kind: 'warmup',
        title: 'Warm-up and preparation',
        exercises: [
          WARMUP_FLOW,
          SCISSOR_SLIDES(2, '8 each side'),
          ex('Single-arm downward dog', 1, '6 each side', ['mobility']),
          ex('Single-arm bar hang with box assist', 3, '20–30 s each side', ['grip', 'mobility']),
          ex('Deep tier squat jumps', 2, '8', ['plyometric', 'squat'], { restSec: 90 }),
        ],
      },
      { label: 'Test 1', kind: 'test', title: '3RM — Squat', exercises: [ex('Barbell front squat', 1, 'Test your 3RM', ['squat', 'testing'], { notes: 'Or your squat of choice' })] },
      { label: 'Test 2', kind: 'test', title: '3RM — Bench', exercises: [ex('Barbell bench press', 1, 'Test your 3RM', ['upper-push', 'testing'])] },
      { label: 'Test 3', kind: 'test', title: '3RM — Deadlift', exercises: [ex('Trap bar deadlift', 1, 'Test your 3RM', ['hinge', 'testing'])] },
      { label: 'Test 4', kind: 'test', title: '3RM — Chin-up', exercises: [ex('Weighted chin-up', 1, 'Test your 3RM', ['upper-pull', 'testing'])] },
    ],
  },
  {
    id: 'accel-cod',
    title: 'Acceleration & Change of Direction',
    category: 'speed',
    purpose: 'First-step speed, acceleration and cutting — winning the race to the ball and getting past or staying with a player.',
    source: 'Session 1 — Accel / COD Day sheet',
    groups: [
      { label: 'Warm-up', kind: 'warmup', title: 'Warm-up', exercises: [ex('Warm-up flow', 1, '10', ['mobility', 'activation']), SCISSOR_SLIDES(1, '10 each side')] },
      {
        label: 'A',
        kind: 'superset',
        title: 'Superset A — trunk & hip isometrics',
        accessory: true,
        exercises: [
          ex('Loaded V-sit ISO', 2, '30 s hold', ['trunk', 'isometric']),
          ex('Lateral glute holds', 2, '10 each side', ['lateral', 'isometric']),
          ex('Psoas bridge march (banded)', 2, '8 each side', ['activation', 'hamstring']),
        ],
      },
      {
        label: 'B',
        kind: 'superset',
        title: 'Superset B — ankle, lateral & reactive prep',
        accessory: true,
        exercises: [
          ex('Bent-knee calf ISO push', 2, '7 s max push × 3 each side', ['calf', 'isometric']),
          ex('Banded rocket launchers', 2, '5 each side', ['acceleration', 'power'], { restSec: 90 }),
          ex('Lateral ISO push', 2, '5–10 s push each side', ['lateral', 'isometric']),
          ex('Banded lateral shuffle step', 2, '6 each side', ['lateral', 'change-of-direction']),
        ],
      },
      {
        label: 'C',
        kind: 'block',
        title: 'Block C — acceleration',
        exercises: [
          ex('2-point acceleration', 1, '4 × 15 m', ['acceleration'], { restSec: 90 }),
          ex('Band-resisted acceleration', 3, '10 m', ['acceleration'], { restSec: 60 }),
          ex('Band-resisted acceleration (100%)', 3, '20 m', ['acceleration'], { restSec: 60 }),
          ex('Half-kneeling start acceleration', 1, '3–4 reps', ['acceleration'], { restSec: 120 }),
        ],
      },
      {
        label: 'D',
        kind: 'block',
        title: 'Block D — change of direction',
        exercises: [
          ex('Crossover bound', 1, '5 × 20 m each side', ['lateral', 'plyometric'], { restSec: 90 }),
          ex('45-degree cut to sprint', 2, '3 each side @ 80–90%', ['change-of-direction', 'acceleration'], { restSec: 90 }),
          ex('Lateral shuffle — 2 out, 1 back', 3, '0–13 m', ['lateral', 'change-of-direction'], { restSec: 90 }),
        ],
      },
    ],
  },
  {
    id: 'full-body-1',
    title: 'Full Body Strength & Power',
    category: 'gym',
    purpose: 'Heavy hinge, single-leg and upper-body strength with jumps and pulls for power.',
    source: 'Session 2 — Full Body 1 sheet',
    groups: [
      {
        label: 'Warm-up',
        kind: 'warmup',
        title: 'Warm-up',
        exercises: [ex('Warm-up flow', 1, '1 round', ['mobility', 'activation'], { restSec: 90 }), ex('Lunge with reach for hip internal rotation', 2, '6 each side', ['mobility', 'single-leg'])],
      },
      {
        label: 'A',
        kind: 'superset',
        title: 'Superset A — power',
        exercises: [
          ex('Barbell clean high pull', 3, '3', ['power', 'hinge'], { restSec: 90 }),
          ex('Band-resisted broad jump', 3, '3', ['power', 'plyometric'], { restSec: 90 }),
        ],
      },
      {
        label: 'B',
        kind: 'superset',
        title: 'Superset B — hinge + pull',
        exercises: [
          ex('Trap bar deadlift', 3, '6–8, build to heavy', ['hinge']),
          ex('Chin-ups — knees elevated', 3, '8–12', ['upper-pull', 'trunk']),
        ],
      },
      {
        label: 'C',
        kind: 'superset',
        title: 'Superset C — press + single leg',
        exercises: [
          ex('Dumbbell incline bench press', 3, '8–12, heavy', ['upper-push']),
          ex('Dumbbell Bulgarian split squat', 3, '5–6 each side, load up heavy', ['single-leg', 'squat']),
        ],
      },
      {
        label: 'D',
        kind: 'superset',
        title: 'Superset D — arms & hamstrings',
        accessory: true,
        exercises: [
          ex('Dumbbell concentration curl', 3, '10–12 each side', ['arms']),
          ex('Close-grip push-up', 3, 'Max reps', ['upper-push', 'arms']),
          ex('Single-leg med ball hamstring curl', 2, '5 each side', ['hamstring'], { restSec: 90 }),
        ],
      },
    ],
  },
  {
    id: 'lower-strength-prep',
    title: 'Lower Strength & Hip Prep',
    category: 'gym',
    purpose: 'Hip mobility, rotation and hinge control — robustness work for hips, groin and hamstrings.',
    source: 'Session 3 — Lower Strength & Prep sheet',
    groups: [
      {
        label: 'Warm-up',
        kind: 'warmup',
        title: 'Warm-up',
        exercises: [SCISSOR_SLIDES(2, '8–10 each side'), ex('Banded deadbug', 2, '8 each side (band around feet)', ['trunk', 'activation'])],
      },
      {
        label: 'A',
        kind: 'superset',
        title: 'Superset A — hip range',
        exercises: [
          ex('Cable / band lengthened-bias with partials', 2, '12–15 each side', ['mobility', 'adductor']),
          ex('Hip IR openers', 2, '15–20 each side', ['mobility']),
        ],
      },
      {
        label: 'B',
        kind: 'superset',
        title: 'Superset B — hip rotation',
        exercises: [
          ex('Side-lying hip rollovers', 1, '10 each side', ['mobility'], { restSec: 90 }),
          ex('Banded hip pull-aparts (IR)', 1, '10', ['activation'], { restSec: 90 }),
        ],
      },
      {
        label: 'C',
        kind: 'superset',
        title: 'Superset C — hinge control',
        exercises: [
          ex('Kneeling hinge', 1, '5 slow & controlled', ['hinge'], { restSec: 90 }),
          ex('Kickstand hinge', 1, '5 slow & controlled each side', ['hinge', 'single-leg'], { restSec: 90 }),
          ex('Single-leg hinge swings', 1, '20 each side', ['hinge', 'single-leg'], { restSec: 90 }),
          ex('Lateral hinge to hip lock', 2, '5 each side', ['hinge', 'lateral'], { restSec: 90 }),
        ],
      },
    ],
  },
  {
    id: 'plyometric-day',
    title: 'Plyometric Day',
    category: 'plyometric',
    purpose: 'Stiff, reactive ankles and lateral bounding — quick feet and repeat jumping for contests.',
    sourceMinutes: 31,
    source: 'Plyometric Day sheet',
    groups: [
      { label: 'Warm-up', kind: 'warmup', title: 'Warm-up', exercises: [WARMUP_FLOW] },
      {
        label: 'A',
        kind: 'superset',
        title: 'Superset A — pogos',
        exercises: [ex('Pogos forward', 3, '10', ['plyometric', 'calf']), ex('Pogos backwards', 3, '10', ['plyometric', 'calf'])],
      },
      {
        label: 'B',
        kind: 'superset',
        title: 'Superset B — lateral',
        exercises: [
          ex('Lateral pogo jumps', 3, '12 each way', ['plyometric', 'lateral'], { restSec: 90 }),
          ex('Lateral hops between plates', 2, '10 each side', ['plyometric', 'lateral'], { restSec: 90 }),
        ],
      },
      {
        label: 'C',
        kind: 'superset',
        title: 'Superset C — power',
        exercises: [
          ex('Medicine ball skaters', 2, '6 each side, cover ground', ['lateral', 'power'], { restSec: 90 }),
          ex('Dumbbell suitcase jump squats', 3, '6 (10–15 kg dumbbells)', ['power', 'squat'], { restSec: 90 }),
        ],
      },
    ],
  },
  {
    id: 'max-velocity',
    title: 'Max Velocity Day',
    category: 'speed',
    purpose: 'Top-speed running mechanics and exposure — open-field breaks and chasing down.',
    sourceMinutes: 57,
    source: 'Max Velocity Day sheet',
    groups: [
      {
        label: 'Warm-up',
        kind: 'warmup',
        title: 'Prep with purpose',
        accessory: true,
        exercises: [
          ex('Warm-up flow', 1, '1 round', ['mobility', 'activation'], { restSec: 80 }),
          ex('Banded hip extension and lateral flexion', 2, '10–12 each side', ['activation'], { restSec: 90 }),
          ex('Seated hip internal rotation with foam roller', 2, '8 each side', ['mobility']),
          ex('Banded hip lock march', 2, '10 each side — tall', ['activation'], { restSec: 90 }),
          ex('Deadbug with banded contralateral reach', 2, '8 each side', ['trunk']),
          ex('Candlestick spine opener', 2, '10 each side', ['mobility']),
        ],
      },
      {
        label: 'A',
        kind: 'superset',
        title: 'Superset A — coordination & reactivity',
        exercises: [
          ex('A-frame long lever push (coordination)', 2, '10 s each side × 2', ['max-velocity', 'isometric'], { restSec: 90 }),
          ex('A-position hip lock pogo with PB hip flexion', 2, '10–12 each side', ['max-velocity', 'plyometric'], { restSec: 90 }),
          ex('A-switch single with ball rotation', 2, '5 each side', ['max-velocity', 'rotation']),
          ex('Reactive boom switch', 2, '5 each side', ['plyometric', 'max-velocity']),
        ],
      },
      {
        label: 'B',
        kind: 'block',
        title: 'Block B — sprint drills',
        exercises: [
          ex('Ankle / shin dribbles', 4, '20 m (low → medium → high)', ['max-velocity', 'calf'], { restSec: 90 }),
          ex('Sled-resisted scissors', 3, '20 m (with / without sled)', ['max-velocity'], { restSec: 60 }),
        ],
      },
      {
        label: 'C',
        kind: 'block',
        title: 'Block C — speed',
        exercises: [
          ex('0–30/40 m build-up sprints', 3, 'Build-ups at 60%, 70%, 80%', ['max-velocity'], { restSec: 40 }),
          ex('Flying sprints with gradual build-up', 1, '3–4 reps', ['max-velocity'], { restSec: 180 }),
        ],
      },
    ],
  },
  {
    id: 'game-day-primer',
    title: 'Game-Day Primer (Power)',
    category: 'primer',
    purpose: 'Short, sharp neural primer for game day or the day before — feel fast without fatigue.',
    source: 'Sessions 3 & 4 — Field Prep (Primer) sheet',
    groups: [
      {
        label: 'Warm-up',
        kind: 'warmup',
        title: 'Mobility and activation',
        exercises: [
          WARMUP_FLOW,
          SCISSOR_SLIDES(1, '10 each side'),
          ex('Pelvic tilts', 1, '10–15', ['mobility']),
          ex('Isolated hip lock', 1, '8 each side', ['activation']),
          ex('Side-lying hip rollovers', 1, '10 each side', ['mobility']),
          ex('Banded deadbug psoas march', 1, '8 each side', ['trunk', 'activation']),
          ex('Banded rotation to lateral flexion', 1, '6 each side', ['rotation', 'trunk']),
        ],
      },
      {
        label: 'A',
        kind: 'superset',
        title: 'Superset A — upper power',
        exercises: [
          ex('Single-arm landmine push press', 3, '4 each side (heavy)', ['upper-push', 'power'], { notes: '2 sets if same day as a game' }),
          ex('Single-arm med ball punch throw', 3, '4 each side', ['rotation', 'power']),
        ],
      },
      {
        label: 'B',
        kind: 'superset',
        title: 'Superset B — isometrics & reactive',
        exercises: [
          ex('Ankle / calf ISO push', 2, '10 s push each side', ['calf', 'isometric']),
          ex('Lateral ISO push', 2, '10 s push each side', ['lateral', 'isometric']),
          ex('Lateral rebound switch', 2, '3 each side', ['lateral', 'plyometric']),
        ],
      },
      {
        label: 'C',
        kind: 'superset',
        title: 'Superset C — lower power',
        exercises: [
          ex('Elevated trap bar deadlift', 3, '3 at 85%', ['hinge', 'power'], { notes: '2 sets on game day' }),
          ex('Depth drop to broad jump', 3, '3', ['plyometric', 'power'], { assumed: true, notes: 'Prescription not visible on the sheet — 3 × 3 assumed' }),
        ],
      },
    ],
  },
  {
    id: 'gd1-primer',
    title: 'Primer Session (GD-1 Strength)',
    category: 'primer',
    purpose: 'Game day or GD-1 (5–24 h before): reactive prep plus moderate strength for hips, calves and groin.',
    sourceMinutes: 41,
    source: 'Primer Session sheet',
    groups: [
      {
        label: 'Warm-up',
        kind: 'warmup',
        title: 'Warm-up',
        exercises: [
          ex('Warm-up flow', 1, '1 round', ['mobility', 'activation'], { restSec: 90 }),
          SCISSOR_SLIDES(1, '10 each side'),
          ex('Pelvic tilts', 1, '10–15', ['mobility']),
          ex('Isolated hip lock', 1, '8–10 each side', ['activation']),
          ex('Side-lying hip rollovers', 1, '10 each side', ['mobility']),
          ex('Foam roller bridge ISO', 1, '10 s holds each side', ['isometric', 'adductor'], { restSec: 60 }),
          ex('Wall switch and reach', 2, '6 each side', ['max-velocity', 'trunk'], { restSec: 30 }),
        ],
      },
      {
        label: 'A',
        kind: 'superset',
        title: 'Superset A — lateral & reactive',
        exercises: [
          ex('Lateral ISO push', 2, '10 s push × 2 each side', ['lateral', 'isometric'], { notes: 'Push into a wall if no ball' }),
          ex('Lateral bound', 2, '6 each side — cover max ground', ['lateral', 'plyometric'], { restSec: 60 }),
          ex('Single-leg pogo jumps', 2, '12 each side', ['plyometric', 'calf']),
          ex('Depth switches (boom booms)', 2, '5 each side', ['plyometric'], { restSec: 60 }),
        ],
      },
      {
        label: 'B',
        kind: 'superset',
        title: 'Superset B — squat + rotation',
        exercises: [
          ex('Barbell front squat', 3, '6–8 (heels slightly raised)', ['squat'], { notes: 'Or back squat' }),
          ex('Half-kneeling cable rotations', 3, '8–10 each side', ['rotation', 'trunk'], { restSec: 90 }),
        ],
      },
      {
        label: 'C',
        kind: 'superset',
        title: 'Superset C — hinge + calf',
        exercises: [
          ex('Single-leg barbell RDL', 3, '8–10 each side', ['hinge', 'single-leg', 'hamstring'], { restSec: 90 }),
          ex('Smith machine calf raise (2 up, 1 down)', 3, '5 each side', ['calf'], { restSec: 90 }),
        ],
      },
      {
        label: 'D',
        kind: 'superset',
        title: 'Superset D — groin & hip flexor',
        accessory: true,
        exercises: [
          ex('Copenhagen straight leg', 3, '8–10 each side', ['adductor']),
          ex('Hip flexor sit-ups', 3, '8–10 each side', ['trunk'], { restSec: 90 }),
        ],
      },
    ],
  },
  {
    id: 'pitch-prep',
    title: 'Minimal Equipment Pitch Prep',
    category: 'pitch',
    purpose: 'A pitch-side session with just a band and a ball — hips, groin and reactive lower legs.',
    sourceMinutes: 32,
    source: 'Minimal Equipment Pitch Prep sheet',
    groups: [
      {
        label: 'Warm-up',
        kind: 'warmup',
        title: 'Warm-up',
        exercises: [
          ex('Warm-up flow', 1, '1 round', ['mobility', 'activation'], { restSec: 90 }),
          ex('Pelvic tilts', 2, '10', ['mobility']),
          ex('Banded deadbug variation', 2, '10 each side', ['trunk'], { restSec: 30 }),
        ],
      },
      {
        label: 'A',
        kind: 'superset',
        title: 'Superset A — hip control',
        exercises: [
          ex('Hip aeroplanes', 2, '10 each side', ['single-leg', 'mobility']),
          ex('RDL variation', 2, '10 each side', ['hinge', 'hamstring']),
          ex('Isolated hip lock (light band around feet)', 2, '10 each side', ['activation'], { restSec: 45 }),
        ],
      },
      {
        label: 'B',
        kind: 'superset',
        title: 'Superset B — isometrics',
        exercises: [
          ex('Foam roller bridge ISO', 1, '10 s holds each side', ['isometric', 'adductor'], { restSec: 60 }),
          ex('Wall switch and reach', 2, '6 each side', ['max-velocity', 'trunk'], { restSec: 30 }),
          ex('Lateral ISO push', 2, '10 s push × 2 each side', ['lateral', 'isometric'], { notes: 'Push into a wall' }),
        ],
      },
      {
        label: 'C',
        kind: 'superset',
        title: 'Superset C — reactive',
        exercises: [
          ex('Lateral bound', 2, '6 each side — cover max ground', ['lateral', 'plyometric'], { restSec: 60 }),
          ex('Single-leg pogo jumps', 2, '12 each side', ['plyometric', 'calf']),
          ex('Depth switches (boom booms)', 2, '5 each side', ['plyometric'], { restSec: 60 }),
        ],
      },
    ],
  },
];

export const CORE_BY_ID: Record<string, CoreSession> = Object.fromEntries(CORE_SESSIONS.map((s) => [s.id, s]));
