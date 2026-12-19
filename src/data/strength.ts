/**
 * Strength, power and plyometric progressions.
 *
 * Covered every week: knee-dominant, hip-dominant, unilateral, hamstring,
 * calf/soleus, adductor, upper push and pull, trunk, power/plyometrics.
 * Loads are guided by reps in reserve (RIR) because exact loads are unknown;
 * nothing is programmed to failure.
 */
import type { ExercisePrescription, SessionBlock } from '@/types';
import { block, ex, RIR, scale, type BuildContext } from './buildContext';

type Scheme = { sets: number; reps: string; effort: string };

/** Main-lift schemes by week. Sets rise first, then load (effort), then reps drop. */
const KNEE_MAIN: Record<'club' | 'performance', Record<number, Scheme>> = {
  club: {
    1: { sets: 2, reps: '8', effort: RIR.r4 },
    2: { sets: 3, reps: '8', effort: RIR.r34 },
    3: { sets: 3, reps: '8', effort: RIR.r3 },
    4: { sets: 3, reps: '6', effort: RIR.r3 },
    5: { sets: 4, reps: '6', effort: RIR.r23 },
    6: { sets: 2, reps: '6', effort: RIR.r4 },
    7: { sets: 4, reps: '5', effort: RIR.r23 },
    8: { sets: 4, reps: '5', effort: RIR.r2 },
    9: { sets: 4, reps: '4', effort: RIR.r2 },
    10: { sets: 3, reps: '4', effort: RIR.fast },
    11: { sets: 3, reps: '3', effort: RIR.fast },
    12: { sets: 2, reps: '3', effort: RIR.fast },
  },
  performance: {
    1: { sets: 3, reps: '6', effort: RIR.r34 },
    2: { sets: 3, reps: '6', effort: RIR.r3 },
    3: { sets: 4, reps: '6', effort: RIR.r3 },
    4: { sets: 4, reps: '5', effort: RIR.r23 },
    5: { sets: 5, reps: '5', effort: RIR.r23 },
    6: { sets: 2, reps: '5', effort: RIR.r4 },
    7: { sets: 4, reps: '4', effort: RIR.r2 },
    8: { sets: 5, reps: '3', effort: RIR.r2 },
    9: { sets: 4, reps: '3', effort: RIR.r12 },
    10: { sets: 3, reps: '3', effort: RIR.fast },
    11: { sets: 3, reps: '2', effort: RIR.fast },
    12: { sets: 2, reps: '2', effort: RIR.fast },
  },
};

const MAIN_PROGRESSION = 'Weeks 1–3: add a set, then load, reps unchanged. Weeks 4–9: heavier, fewer reps. Weeks 10–12: lighter sets moved fast.';

// ---------- Plyometrics ----------

/** 1 = landing skills, 2 = jumps & bounds, 3 = reactive. Gated by experience and pathway. */
export function plyoStage(ctx: BuildContext): 1 | 2 | 3 {
  let stage = ctx.week <= 3 ? 1 : ctx.week <= 6 ? 2 : 3;
  if (ctx.experience === 'novice') stage -= 1;
  if (ctx.pathway === 'club') stage = Math.min(stage, 2);
  return Math.max(1, Math.min(3, stage)) as 1 | 2 | 3;
}

export function plyometricBlock(ctx: BuildContext): SessionBlock {
  const stage = plyoStage(ctx);
  const v = ctx.volume;
  const lateral = ctx.positionProfile.lateral;
  let items: ExercisePrescription[];
  if (stage === 1) {
    items = [
      ex(ctx, 'snap-down', scale(3, v), '4', 45, RIR.control),
      ex(ctx, 'pogo', 2, '10', 45, RIR.control),
      ex(ctx, 'lateral-hop-stick', scale(2, v), '3 each side', 45, RIR.control),
    ];
  } else if (stage === 2) {
    items = [
      ex(ctx, 'box-jump', scale(4, v), '3', 60, RIR.power),
      ex(ctx, 'lateral-bound', scale(lateral ? 3 : 2, v), '3 each side', 60, RIR.power),
      ex(ctx, 'pogo', 2, '12', 45, RIR.control),
    ];
  } else {
    const advanced = ctx.experience === 'advanced';
    items = [
      ex(ctx, 'hurdle-hop', scale(3, v), '4', 60, RIR.power),
      ex(ctx, advanced ? 'drop-jump' : 'broad-jump', scale(3, v), '3', 75, RIR.power),
      ex(ctx, lateral ? 'lateral-bound' : 'single-leg-bound', scale(2, v), '3 each side', 75, RIR.power),
    ];
  }
  const contacts = items.reduce((sum, i) => {
    const n = parseInt(i.reps, 10) || 0;
    return sum + i.sets * n * (i.reps.includes('each side') ? 2 : 1);
  }, 0);
  const label = stage === 1 ? 'Landing skills' : stage === 2 ? 'Jumps & bounds' : 'Reactive plyometrics';
  return block(
    'plyo',
    `Plyometrics · ${label}`,
    'power',
    items,
    `About ${contacts} ground contacts. Land quietly; end the block if landings get sloppy. Jumping progresses only as landing quality allows.`,
  );
}

// ---------- Gym A: knee-dominant, unilateral, calf, adductor ----------

export function lowerStrengthBlock(ctx: BuildContext): SessionBlock {
  const w = ctx.week;
  const club = ctx.pathway === 'club';
  const s = KNEE_MAIN[ctx.pathway][w];
  const knee = club && w <= 3 ? 'goblet-squat' : 'back-squat';
  const uni = club && w <= 3 ? 'split-squat' : 'rfess';
  const uniSets = w === 6 || w >= 11 ? 2 : w <= 1 ? 2 : 3;
  const calf = w <= 3 || w === 6 ? 'soleus-raise' : 'calf-raise';
  const calfReps = w <= 3 ? '15' : w === 6 ? '12' : '8–10 each leg (loaded)';
  const longLever = !club ? w >= 4 : w >= 7 && ctx.experience !== 'novice';
  const copeHold = w <= 3 ? [15, 20, 25][w - 1] : w === 6 ? 15 : w >= 10 ? 20 : w <= 5 ? 25 : 30;
  const copeSets = w === 6 || w >= 10 || w === 1 ? 2 : 3;

  return block(
    'strength',
    'Lower-Body Strength',
    'strength',
    [
      ex(ctx, knee, s.sets, s.reps, 150, s.effort, { progression: MAIN_PROGRESSION }),
      ex(ctx, uni, uniSets, w <= 3 ? '8 each leg' : '6 each leg', 90, w === 6 ? RIR.r4 : RIR.r3),
      ex(ctx, calf, w === 6 || w >= 11 ? 2 : 3, calfReps, 60, w <= 3 ? RIR.r3 : RIR.r2, {
        progression: 'Bodyweight bent-knee raises first, then heavy loaded raises for calf/soleus capacity.',
      }),
      ex(ctx, 'copenhagen', copeSets, `${copeHold} s each side (${longLever ? 'long' : 'short'} lever)`, 60, RIR.control, {
        holdSec: copeHold,
        perSide: true,
        progression: 'Short lever → long lever, then longer holds (based on the progression levels used in the Harøy 2019 trial).',
      }),
    ],
    'Move to the gym. 2–3 lighter ramp-up sets before your first working set.',
  );
}

// ---------- Gym B: hip-dominant + hamstring ----------

export function hipHamstringBlock(ctx: BuildContext): SessionBlock {
  const w = ctx.week;
  const club = ctx.pathway === 'club';
  const hip =
    w <= 3 ? (club ? 'db-rdl' : 'rdl') : 'trap-bar-deadlift';
  const hipScheme: Scheme =
    w <= 3
      ? { sets: w === 1 ? 2 : 3, reps: '8', effort: w === 3 ? RIR.r3 : RIR.r34 }
      : w === 6
        ? { sets: 2, reps: '5', effort: RIR.r4 }
        : w <= 9
          ? { sets: club ? 3 : 4, reps: w <= 5 ? '6' : '4', effort: w <= 5 ? RIR.r23 : RIR.r2 }
          : { sets: w === 10 ? 3 : 2, reps: '3', effort: RIR.fast };
  const nordicTable: Record<number, [number, number]> = {
    1: [2, 3], 2: [2, 4], 3: [3, 4], 4: [3, 5], 5: [3, 6], 6: [2, 4],
    7: [3, 5], 8: [3, 5], 9: [3, 5], 10: [2, 5], 11: [2, 4], 12: [2, 4],
  };
  const [nSets, nReps] = nordicTable[w];
  const nordicReps = club ? Math.max(3, nReps - 1) : nReps;

  return block(
    'hip',
    'Hip & Hamstring Strength',
    'strength',
    [
      ex(ctx, hip, hipScheme.sets, hipScheme.reps, 150, hipScheme.effort, { progression: MAIN_PROGRESSION }),
      ex(ctx, 'nordic', nSets, String(nordicReps), 90, RIR.control, {
        progression: 'Reps build slowly over weeks 1–5, then are maintained. Expect some soreness in week 1 — that is why the start is small.',
      }),
      ex(ctx, w <= 6 ? 'single-leg-hamstring-bridge' : 'single-leg-rdl', w === 6 || w >= 11 ? 2 : 3, '8 each leg', 60, RIR.r3),
    ],
    'Nordics are placed away from your speed day where your schedule allows.',
  );
}

// ---------- Upper body & trunk ----------

export function upperBlock(ctx: BuildContext, variant: 'A' | 'B'): SessionBlock {
  const w = ctx.week;
  const club = ctx.pathway === 'club';
  const sets = w === 1 || w === 6 || w >= 11 ? 2 : w <= 3 ? 3 : club ? 3 : 4;
  const reps = w <= 3 ? '8' : w <= 6 ? '6' : w <= 9 ? '5' : '4';
  const effort = w <= 3 ? RIR.r34 : w === 6 ? RIR.r4 : w <= 9 ? RIR.r23 : RIR.fast;
  const items: ExercisePrescription[] =
    variant === 'A'
      ? [
          ex(ctx, club ? 'db-bench' : 'bench-press', sets, reps, 120, effort),
          ex(ctx, club ? 'db-row' : 'chin-up', sets, club ? `${reps} each arm` : reps, 120, effort),
          ex(ctx, w <= 6 ? 'pallof-press' : 'side-plank', 2, w <= 6 ? '8 each side' : '30 s each side', 45, RIR.control, w <= 6 ? {} : { holdSec: 30, perSide: true }),
        ]
      : [
          ex(ctx, club ? 'db-push-press' : 'push-press', sets, reps, 120, w >= 7 ? RIR.fast : effort),
          ex(ctx, 'chin-up', sets, reps, 120, effort),
          ex(ctx, w <= 6 ? 'dead-bug' : 'side-plank-rotation', 2, '6 each side', 45, RIR.control),
        ];
  if (ctx.sport === 'hurling') {
    items.push(
      variant === 'A'
        ? ex(ctx, 'band-external-rotation', 2, '12 each arm', 45, RIR.control, { progression: 'Included for hurlers to support the shoulder through striking volume (coaching practice).' })
        : ex(ctx, 'farmer-carry', 2, '30 m', 60, RIR.r3, { progression: 'Grip and trunk work for hurlers (coaching practice).' }),
    );
  }
  return block(`upper-${variant}`, variant === 'A' ? 'Upper-Body Strength & Trunk' : 'Upper-Body Power & Pull', 'strength', items);
}

// ---------- Power (Gym B) ----------

export function powerBlock(ctx: BuildContext): SessionBlock {
  const w = ctx.week;
  const club = ctx.pathway === 'club';
  const rotSets = (ctx.sport === 'hurling' ? 3 : 2) + (w >= 7 ? 1 : 0);
  const items: ExercisePrescription[] = [ex(ctx, 'mb-rotational-throw', scale(rotSets, ctx.volume), '4 each side', 45, RIR.power)];
  if (w <= 3) {
    items.push(ex(ctx, 'mb-chest-pass', 2, '5', 45, RIR.power));
  } else {
    items.push(
      club || ctx.experience === 'novice'
        ? ex(ctx, 'kb-swing', scale(3, ctx.volume), '8', 75, RIR.power)
        : ex(ctx, 'trap-bar-jump', scale(w >= 7 ? 4 : 3, ctx.volume), '3', 90, RIR.power),
    );
  }
  return block('power', 'Power', 'power', items, 'Power first, while fresh. If speed of movement drops, end the set.');
}
