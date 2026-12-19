/**
 * Weekly session builders for the 12-week engine.
 *
 * Each slot builder composes shared blocks (conditioning library, strength,
 * plyometrics) and applies:
 *   - capacity  → running volume
 *   - pathway   → exercise complexity, plyometric ceiling, repeated sprints
 *   - position  → emphasis (conditioning volume, speed, change of direction, lateral)
 *   - test data → personal pace targets (when a 2 km time trial exists)
 * Only one main variable per quality changes from one week to the next.
 *
 * DEMONSTRATION PROGRAMME — must be reviewed by a qualified GAA strength &
 * conditioning coach before real-world deployment.
 */
import type { Intensity, RunIntensity, RunPrescription, Session, SessionBlock, SessionCategory, SlotKey, TestPrescription, WarmUpItem, Equipment, ConditioningType } from '@/types';
import { block, byCapacity, byPath, ex, RIR, scale, type BuildContext } from './buildContext';
import {
  acceleration,
  aerobicInterval,
  buildUps,
  deceleration,
  easyAerobic,
  FIELD_ALTERNATIVES,
  flying,
  goalkeeperExplosive,
  hiaInterval,
  LIBRARY_BY_ID,
  repeatedEffort,
  repeatedSprint,
  tempo,
} from './conditioning';
import { hipHamstringBlock, lowerStrengthBlock, plyometricBlock, powerBlock, upperBlock } from './strength';
import { TESTS_BY_ID } from './tests';

export type { BuildContext } from './buildContext';

export const RUN_INTENSITY_LABEL: Record<RunIntensity, string> = {
  easy: 'Easy aerobic',
  tempo: 'Controlled tempo',
  threshold: 'Aerobic interval',
  'high-intensity': 'High-intensity interval',
  acceleration: 'Acceleration',
  'max-speed': 'Max-speed exposure',
  'repeated-effort': 'Repeated effort',
};

// ---------- Warm-ups ----------

const FIELD_WARMUP: WarmUpItem[] = [
  { name: 'Easy jog', detail: 'Gentle jog, gradually picking up the pace.', durationSec: 180 },
  { name: 'Dynamic mobility', detail: 'Leg swings, walking lunge with rotation, world’s greatest stretch.', durationSec: 180 },
  { name: 'Activation', detail: 'Glute bridge ×10, pogo hops ×20, lateral shuffles 2 × 15 m.', durationSec: 120 },
  { name: 'Running drills', detail: 'A-march, A-skip, high knees, fast feet — 2 × 20 m each.', durationSec: 180 },
  { name: 'Build-ups', detail: '3 × 40 m at about 60%, 75% and 90% of top speed. Walk back.', durationSec: 150 },
];
const RUN_WARMUP: WarmUpItem[] = [FIELD_WARMUP[0], FIELD_WARMUP[1]];
const GYM_WARMUP: WarmUpItem[] = [
  { name: 'Bike or row', detail: 'Easy pace, raise your temperature.', durationSec: 300 },
  { name: 'Mobility', detail: 'Hip 90/90 switches, ankle rocks, thoracic rotations, band pull-aparts.', durationSec: 180 },
  { name: 'Ramp-up sets', detail: 'Before your first lift: 2–3 lighter sets building towards your working weight.' },
];
const COOLDOWN: WarmUpItem[] = [
  { name: 'Easy walk', detail: 'Bring your breathing down.', durationSec: 180 },
  { name: 'Stretch', detail: 'Hip flexors, hamstrings, calves, adductors — 30 s each.', durationSec: 240 },
];

// ---------- Helpers ----------

function testItem(testId: string, optional: boolean): TestPrescription {
  const t = TESTS_BY_ID[testId];
  return { type: 'test', testId, name: t.name, optional, instructions: t.protocol };
}

function makeSession(
  ctx: BuildContext,
  slot: SlotKey,
  f: {
    title: string;
    category: SessionCategory;
    intensity: Intensity;
    purpose: string;
    adaptation: string;
    warmUp: WarmUpItem[];
    blocks: SessionBlock[];
    coolDown?: WarmUpItem[];
    testIds?: string[];
    targetRpe: [number, number];
    evidence: string[];
    positionNote?: string;
    fieldAlternative?: Session['fieldAlternative'];
  },
): Session {
  const equipment = Array.from(new Set(f.blocks.flatMap((b) => b.items.flatMap((i) => (i.type === 'exercise' ? i.equipment : []))))) as Equipment[];
  return {
    id: `w${ctx.week}-${slot}`,
    week: ctx.week,
    slot,
    planContext: `Week ${ctx.week} · ${ctx.phase.name}. ${ctx.theme}`,
    durationMin: 0, // set by estimateDurationMin in the engine
    equipment,
    coolDown: f.coolDown ?? COOLDOWN,
    ...f,
    evidence: [...new Set([...f.evidence, 'forge-progression-rules'])],
  };
}

const posNote = (ctx: BuildContext, what: string) => `${ctx.positionProfile.line}: ${what}`;

// ---------- Slot: Speed + Lower-Body Strength (HIGH) ----------

function speedItems(ctx: BuildContext): RunPrescription[] {
  const w = ctx.week;
  const extra = ctx.positionProfile.extraSpeedReps;
  const gk = ctx.positionProfile.goalkeeperConditioning;
  const club = ctx.pathway === 'club';
  const v = ctx.volume;
  const items: RunPrescription[] = [];

  if (gk) {
    // Goalkeepers: short accelerations; build-ups instead of flying sprints.
    items.push(acceleration(scale((w <= 3 ? 5 : 6) + 0, v), w <= 3 ? 5 : 10));
    if (w >= 4) items.push(buildUps(scale(2, v), 30));
    return items;
  }

  if (w <= 3) {
    items.push(acceleration(byPath(ctx, 5, 6) + extra, w === 2 ? 10 : 15));
    if (w === 3) items.push(buildUps(2, 40));
  } else if (w <= 6) {
    items.push(acceleration(scale((w === 4 ? 5 : 4) + extra, v), 20));
    if (w === 4) items.push(buildUps(3, 40));
    else items.push(club ? buildUps(scale(3, v), 40) : flying(scale(3 + extra, v), 20, 10));
  } else if (w <= 9) {
    items.push(acceleration(scale((w === 9 ? 2 : 3) + extra, v), 20));
    const reps = w === 7 ? 3 : 4;
    items.push(club ? flying(reps + extra, 20, w === 9 ? 20 : 10) : flying(reps + extra, w === 9 ? 30 : 20, 20));
  } else {
    items.push(acceleration(scale(2 + extra, v), 20));
    items.push(flying(scale(4 + extra, v), club ? 20 : 30, 20));
  }
  return items;
}

function buildSpeedLower(ctx: BuildContext): Session {
  const w = ctx.week;
  const isTest = w === 1 || w === 12;
  const p = ctx.positionProfile;
  const blocks: SessionBlock[] = [];
  const notes: string[] = [];

  if (isTest) {
    blocks.push(
      block(
        'tests',
        w === 1 ? 'Baseline Speed Tests' : 'Speed Retest',
        'test',
        [testItem('sprint-10m', false), testItem('sprint-20m', false), testItem('broad-jump', true), ...(w === 12 && ctx.readyForRepeatedSprints ? [testItem('rsa-6x30', true)] : [])],
        'Full recovery (2–3 min) between sprint trials. Record your best results in Progress afterwards.',
      ),
    );
  } else {
    blocks.push(block('speed', 'Speed', 'speed', speedItems(ctx), 'First, while fresh. If you are clearly slower than usual or your technique fades, stop the block.'));
    if (p.changeOfDirection && !p.goalkeeperConditioning) {
      blocks.push(block('cod', 'Deceleration & Change of Direction', 'speed', [deceleration(scale(4, ctx.volume))]));
      notes.push('deceleration and change-of-direction work added');
    }
    if (p.extraSpeedReps) notes.push('one extra acceleration and top-speed rep');
    if (p.goalkeeperConditioning) notes.push('short accelerations and build-ups instead of flying sprints');
  }
  if (!isTest || w === 1) blocks.push(plyometricBlock(ctx));
  if (p.lateral) notes.push('lateral bounds emphasised in plyometrics');
  blocks.push(lowerStrengthBlock(ctx));

  return makeSession(ctx, 'speed-lower', {
    title: isTest ? (w === 1 ? 'Speed Baseline + Lower Strength' : 'Speed Retest + Lower Strength') : 'Speed + Lower-Body Strength',
    category: isTest ? 'testing' : 'speed-strength',
    intensity: 'high',
    purpose:
      w <= 3
        ? 'Develop acceleration, learn to land well and build knee-dominant, single-leg, calf and groin strength.'
        : w <= 6
          ? 'Longer accelerations, controlled top-speed running, jumps, and heavier lower-body strength.'
          : w <= 9
            ? 'Regular near-top-speed exposure, more reactive plyometrics and heavy, lower-rep strength.'
            : 'Express speed and power with full quality while total volume comes down.',
    adaptation:
      'Speed, plyometrics and heavy leg strength share one demanding day, so your legs get a proper recovery window afterwards instead of being loaded on separate days.',
    warmUp: FIELD_WARMUP,
    blocks,
    testIds: isTest ? ['sprint-10m', 'sprint-20m', 'broad-jump'] : undefined,
    targetRpe: isTest ? [8, 9] : [6, 8],
    evidence: ['bishop-2011-rsa', 'malone-2017-chronic-load', 'suchomel-2016-strength', 'haroy-2019-copenhagen', 'plyometric-team-sport'],
    positionNote: notes.length ? posNote(ctx, notes.join('; ') + '.') : undefined,
  });
}

// ---------- Slot: Conditioning (HIGH) ----------

function conditioningItem(ctx: BuildContext): { item: RunPrescription; title: string; category: SessionCategory } {
  const w = ctx.week;
  const p = ctx.positionProfile;
  const vol = p.conditioningVolume * ctx.volume;
  const mas = ctx.mas;

  if (p.goalkeeperConditioning && w >= 7) {
    const sets = { 7: 2, 8: 3, 9: 3, 10: 3, 11: 2 }[w] ?? 2;
    return { item: goalkeeperExplosive(sets, 6), title: 'Goalkeeper Explosive Conditioning', category: 'repeated-effort' };
  }
  if (w <= 3) {
    const [sets, reps] = ({
      2: byCapacity(ctx, [2, 6], [2, 8], [3, 8]),
      3: byCapacity(ctx, [2, 8], [3, 8], [3, 10]),
    } as Record<number, [number, number]>)[w];
    return { item: tempo(sets, scale(reps, vol, 4)), title: 'Controlled Tempo', category: 'aerobic' };
  }
  if (w <= 5) {
    const [reps, dur] = w === 4 ? [byCapacity(ctx, 4, 5, 6), 180] : byCapacity<[number, number]>(ctx, [5, 180], [4, 240], [5, 240]);
    // Aerobic-emphasis roles get one extra rep instead of the volume multiplier (never both).
    const n = p.aerobicEmphasis ? scale(reps + 1, ctx.volume, 3) : scale(reps, vol, 3);
    return { item: aerobicInterval(n, dur, mas), title: 'Aerobic Intervals', category: 'threshold' };
  }
  if (w <= 8) {
    const [sets, reps] = w === 7 ? byCapacity<[number, number]>(ctx, [2, 6], [2, 8], [3, 8]) : byCapacity<[number, number]>(ctx, [2, 10], [2, 12], [3, 12]);
    const n = p.aerobicEmphasis ? scale(reps + 2, ctx.volume, 4) : scale(reps, vol, 4);
    return {
      item: hiaInterval(sets, n, w === 7 ? 30 : 15, mas),
      title: 'High-Intensity Intervals',
      category: 'conditioning',
    };
  }
  const emphasis = p.repeatEffortEmphasis && w <= 10 ? 1 : 0;
  if (w === 9) {
    const [sets, reps, rec] = byCapacity<[number, number, number]>(ctx, [2, 5, 30], [3, 5, 30], [3, 6, 25]);
    return { item: repeatedEffort(sets + emphasis, scale(reps, vol, 4), rec), title: 'Repeated Efforts', category: 'repeated-effort' };
  }
  // Weeks 10–11
  if (ctx.readyForRepeatedSprints) {
    const sets = Math.min(3, byCapacity(ctx, 2, 2, 3) + emphasis);
    return { item: repeatedSprint(scale(sets, ctx.volume)), title: 'Repeated Sprints', category: 'repeated-effort' };
  }
  const [sets, reps] = byCapacity<[number, number]>(ctx, [2, 5], [3, 5], [3, 6]);
  return {
    item: repeatedEffort(scale(sets + emphasis, ctx.volume), scale(reps, p.conditioningVolume, 4), 30),
    title: 'Repeated Efforts',
    category: 'repeated-effort',
  };
}

function buildConditioning(ctx: BuildContext): Session {
  const w = ctx.week;
  const p = ctx.positionProfile;

  if (w === 1 || w === 6 || w === 12) {
    const label = w === 1 ? 'Baseline' : w === 6 ? 'Mid-point' : 'Final';
    return makeSession(ctx, 'conditioning', {
      title: `${label} Aerobic Test`,
      category: 'testing',
      intensity: 'high',
      purpose:
        w === 1
          ? 'Record your aerobic starting point. A 2 km time trial lets FORGE set personal running targets.'
          : w === 6
            ? 'Mid-point check during the unload week. A new 2 km time trial updates your running targets for weeks 7–12.'
            : 'Retest and compare only with your own earlier results.',
      adaptation: 'Testing gives you and your coach objective information instead of guesswork.',
      warmUp: FIELD_WARMUP,
      blocks: [
        block(
          'test',
          'Aerobic Test',
          'test',
          [testItem('time-trial-2km', false), testItem('bronco', true)],
          'Do the 2 km time trial (FORGE uses it for your targets). The Bronco is an optional alternative if you have no measured route — FORGE cannot set pace targets from it. Never do both on the same day.',
        ),
      ],
      testIds: ['time-trial-2km', 'bronco'],
      targetRpe: [9, 10],
      evidence: ['bellenger-2015-mas'],
    });
  }

  const { item, title, category } = conditioningItem(ctx);
  const lib = LIBRARY_BY_ID[item.libraryId as ConditioningType];
  const volChanged = p.conditioningVolume !== 1 || p.aerobicEmphasis || p.repeatEffortEmphasis || p.goalkeeperConditioning;
  const rsaBlocked = w >= 10 && !ctx.readyForRepeatedSprints && !p.goalkeeperConditioning;

  return makeSession(ctx, 'conditioning', {
    title,
    category,
    intensity: 'high',
    purpose: lib.purpose,
    adaptation:
      w <= 3
        ? 'Controlled tempo builds aerobic fitness before harder intervals arrive in week 4.'
        : w <= 5
          ? 'Longer intervals raise the pace you can sustain — the base for harder work later.'
          : w <= 8
            ? 'Short intervals near maximal aerobic speed build the engine for repeated hard running.'
            : rsaBlocked
              ? 'Repeated efforts with slightly longer recovery. True repeated sprints are reserved for experienced Performance athletes with a solid running base.'
              : 'Specific repeated high-intensity work, built on the aerobic and speed foundation of earlier weeks.',
    warmUp: FIELD_WARMUP,
    blocks: [block('conditioning', title, 'conditioning', [item], item.target ? 'Targets are from your latest 2 km time trial.' : 'Record a 2 km time trial to get personal distance targets.')],
    targetRpe: lib.group === 'B' ? [5, 6] : lib.group === 'C' ? [7, 8] : [8, 9],
    evidence: [...lib.evidence, ...p.evidence],
    positionNote: volChanged ? posNote(ctx, p.emphasis) : undefined,
    fieldAlternative: FIELD_ALTERNATIVES[lib.id],
  });
}

// ---------- Slot: Aerobic running + Upper strength (MODERATE) ----------

function aerobicRun(ctx: BuildContext): RunPrescription {
  const w = ctx.week;
  const easyMinutes = (weeks: number[]) => weeks[w - 1];
  const low = [20, 25, 30, 30, 35, 25, 30, 30, 30, 25, 20, 20];
  const mod = [25, 30, 35, 35, 40, 25, 35, 35, 35, 30, 25, 20];
  const high = [30, 35, 40, 40, 45, 30, 40, 40, 40, 30, 25, 20];
  // Base phase and low-capacity players: easy aerobic running throughout.
  if (w <= 3 || ctx.capacity === 'low') return easyAerobic(easyMinutes(byCapacity(ctx, low, mod, high)));
  // Others: controlled tempo from week 4 (aerobic intervals happen on the conditioning day).
  const [sets, reps] = w === 6 || w >= 11 ? [2, 6] : byCapacity<[number, number]>(ctx, [2, 6], [2, 8], [3, 8]);
  return tempo(sets, scale(reps, ctx.positionProfile.conditioningVolume, 4));
}

function buildAerobicUpper(ctx: BuildContext): Session {
  const run = aerobicRun(ctx);
  const isEasy = run.intensity === 'easy';
  const blocks: SessionBlock[] = [
    block('aerobic', isEasy ? 'Easy Aerobic Run' : 'Controlled Tempo', 'aerobic', [run], isEasy ? LIBRARY_BY_ID['easy-aerobic'].purpose : 'Tempo keeps aerobic fitness building with low mechanical stress.'),
    upperBlock(ctx, 'A'),
  ];
  // Without a separate strength & power day, hip-dominant and hamstring work moves here.
  if (!ctx.hasStrengthPower) blocks.push(hipHamstringBlock(ctx));
  return makeSession(ctx, 'aerobic-upper', {
    title: `${isEasy ? 'Easy Run' : 'Tempo Run'} + Upper Strength`,
    category: 'aerobic',
    intensity: 'moderate',
    purpose: isEasy
      ? 'Accumulate manageable aerobic volume and build upper-body strength for contact and contesting.'
      : 'Controlled tempo running plus upper-body strength, without adding stress to your legs before demanding days.',
    adaptation: 'Aerobic running at low mechanical stress; upper-body work does not compete with leg recovery.',
    warmUp: RUN_WARMUP,
    blocks,
    targetRpe: isEasy ? [4, 5] : [5, 6],
    evidence: isEasy ? ['easy-aerobic-rationale'] : ['buchheit-laursen-2013'],
  });
}

// ---------- Slot: Strength & Power (MODERATE) ----------

function buildStrengthPower(ctx: BuildContext): Session {
  const w = ctx.week;
  const blocks: SessionBlock[] = [];
  if (w === 3 || w === 12) {
    const tests: TestPrescription[] = [];
    if (ctx.equipment.includes('trap-bar')) tests.push(testItem('trap-bar-3rm', true));
    if (ctx.equipment.includes('barbell') && ctx.equipment.includes('squat-rack')) {
      if (ctx.pathway === 'performance' || w === 12) tests.push(testItem('back-squat-3rm', true));
      tests.push(testItem('bench-3rm', true));
    }
    if (ctx.equipment.includes('pull-up-bar')) tests.push(testItem('chin-up-max', true));
    if (tests.length) {
      blocks.push(block('tests', w === 3 ? 'Optional Strength Check' : 'Optional Strength Retest', 'test', tests, 'Only with good technique and a spotter or coach. Novices: record a solid set at 8/10 effort, not a true maximum.'));
    }
  }
  blocks.push(powerBlock(ctx), hipHamstringBlock(ctx), upperBlock(ctx, 'B'));
  return makeSession(ctx, 'strength-power', {
    title: w <= 3 ? 'Full-Body Strength' : 'Strength & Power',
    category: 'strength-power',
    intensity: 'moderate',
    purpose:
      w <= 3
        ? 'Hip-dominant and hamstring strength, upper-body pulling and pressing, and learning to throw explosively.'
        : w <= 9
          ? 'Heavier hip-dominant strength, Nordic hamstring work and upper-body power.'
          : 'Maintain strength and move fast — lower volume, high quality.',
    adaptation: 'A second strength exposure kept away from your speed day so both get done well.',
    warmUp: GYM_WARMUP,
    blocks,
    coolDown: [COOLDOWN[1]],
    targetRpe: [6, 7],
    evidence: ['suchomel-2016-strength', 'van-dyk-2019-nordic'],
  });
}

// ---------- Slot: Easy aerobic (LOW) ----------

function buildAerobicEasy(ctx: BuildContext): Session {
  const w = ctx.week;
  const minutes = byCapacity(ctx, [20, 25, 25, 30, 30, 20, 30, 30, 30, 25, 20, 20], [25, 30, 30, 35, 35, 25, 35, 35, 35, 30, 25, 20], [30, 35, 35, 40, 40, 25, 40, 40, 40, 30, 25, 20])[w - 1];
  const items: RunPrescription[] = [easyAerobic(minutes)];
  if (w >= 4 && w !== 6) {
    items.push({
      ...buildUps(4, 80),
      intensity: 'tempo',
      libraryId: undefined,
      name: '80 m relaxed strides',
      effortTarget: 'Relaxed and quick, about 80% · walk back',
      description: 'After the run: relaxed strides to keep your legs feeling quick. Not sprints.',
      completionCriteria: 'Smooth and relaxed.',
    });
  }
  return makeSession(ctx, 'aerobic-easy', {
    title: 'Easy Aerobic Run',
    category: 'aerobic',
    intensity: 'low',
    purpose: LIBRARY_BY_ID['easy-aerobic'].purpose,
    adaptation: 'Extra aerobic volume that supports, rather than competes with, your demanding days.',
    warmUp: [FIELD_WARMUP[1]],
    blocks: [block('aerobic', 'Easy Running', 'aerobic', items, 'This must feel easy. Going harder here takes away from your high days. A bike session of the same length is a good alternative.')],
    coolDown: [COOLDOWN[1]],
    targetRpe: [3, 4],
    evidence: ['easy-aerobic-rationale'],
  });
}

// ---------- Slot: Recovery (LOW) ----------

export function buildRecovery(ctx: BuildContext, slot: SlotKey = 'recovery'): Session {
  return makeSession(ctx, slot, {
    title: 'Recovery & Mobility',
    category: 'recovery',
    intensity: 'low',
    purpose: 'Promote recovery and maintain range of movement without adding training stress.',
    adaptation: 'Light movement and mobility help you feel ready for your next demanding session.',
    warmUp: [],
    blocks: [
      block('aerobic', 'Easy Movement', 'aerobic', [
        { ...easyAerobic(15), name: 'Easy bike, swim or walk', gpsSuitable: false, description: 'Very easy — finish feeling better than when you started.', cues: ['Nose breathing only', 'No running if your legs are sore'] },
      ]),
      block('mobility', 'Mobility', 'mobility', [
        ex(ctx, 'mobility-flow', 1, '8 minutes', 0, 'Relaxed · never stretch into pain', { holdSec: 480 }),
        ex(ctx, 'dead-bug', 2, '6 each side', 30, RIR.control),
      ]),
    ],
    coolDown: [{ name: 'Breathing', detail: 'Lie on your back, feet up. Slow breathing: 4 s in, 6 s out.', durationSec: 180 }],
    targetRpe: [2, 3],
    evidence: ['easy-aerobic-rationale'],
  });
}

export const SLOT_BUILDERS: Record<SlotKey, (ctx: BuildContext) => Session> = {
  'speed-lower': buildSpeedLower,
  'aerobic-upper': buildAerobicUpper,
  conditioning: buildConditioning,
  'strength-power': buildStrengthPower,
  'aerobic-easy': buildAerobicEasy,
  recovery: (ctx) => buildRecovery(ctx),
};

/** Load category used by the scheduler. */
export const SLOT_LOAD: Record<SlotKey, Intensity> = {
  'speed-lower': 'high',
  conditioning: 'high',
  'aerobic-upper': 'moderate',
  'strength-power': 'moderate',
  'aerobic-easy': 'low',
  recovery: 'low',
};
