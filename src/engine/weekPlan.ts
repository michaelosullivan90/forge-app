/**
 * Weekly plan and personalisation.
 *
 *  - Chooses which core sessions and running sessions make up the week, by
 *    position and by what the player wants.
 *  - Adds a short GAA position block (P) to the speed day: the movements that
 *    role uses most. These blocks are coaching reasoning built from exercises
 *    in the player's own library, not research-validated prescriptions.
 *  - Keeps sessions short: estimates duration and trims warm-ups and
 *    accessory work first, never the speed work, main lifts or tests.
 */
import { CORE_BY_ID } from '@/data/coreSessions';
import type { SlotKey } from '@/types';
import type { CoreSession, Exercise, ExerciseGroup, PlayerWant, Position, RunSession, RunType, Sport } from '@/types/core';
import { runMinutes, runSession } from './running';

// ---------- Duration ----------

const secondsIn = (reps: string): number | null => {
  const m = /(\d+)\s*s\b/.exec(reps);
  return m ? Number(m[1]) : null;
};

/** Rough minutes for one exercise including its rest. Calibrated against the sheets' stated durations. */
export function exerciseMinutes(e: Exercise, kind: ExerciseGroup['kind']): number {
  if (kind === 'test') return 10; // ramp-up sets + 3RM attempts
  if (e.name.startsWith('Warm-up flow')) return 5;
  const eachSide = /each side|each way/.test(e.reps) ? 1.6 : 1;
  const hold = secondsIn(e.reps);
  const work = hold ? Math.min(60, hold * eachSide * (/× ?2/.test(e.reps) ? 2 : 1)) : 35 * eachSide;
  const rest = e.restSec ?? (kind === 'warmup' ? 15 : 45);
  return (e.sets * (work + rest)) / 60;
}

export function sessionMinutes(s: CoreSession): number {
  const total = s.groups.reduce((t, g) => {
    const g_min = g.exercises.reduce((m, e) => m + exerciseMinutes(e, g.kind), 0);
    // Supersets share rest: alternating exercises saves roughly a quarter of the time.
    return t + (g.kind === 'superset' ? g_min * 0.75 : g_min);
  }, 0);
  return Math.round(total);
}

// ---------- Position blocks (GAA-specific movement) ----------

const p = (name: string, sets: number, reps: string, tags: Exercise['tags'], restSec?: number): Exercise => ({ name, sets, reps, tags, restSec });

export interface PositionBlock {
  title: string;
  why: string;
  exercises: Exercise[];
}

/** Built from movements in the player's own library. Coaching reasoning, not research-validated. */
export function positionBlock(position: Position, sport: Sport): PositionBlock {
  const blocks: Record<Position, PositionBlock> = {
    goalkeeper: {
      title: 'Goalkeeper — lateral push-off & reaction',
      why: 'Shot-stopping and covering the goal need explosive side-to-side push-offs and quick recovery to your feet.',
      exercises: [
        p('Lateral ISO push', 2, '10 s push each side', ['lateral', 'isometric']),
        p('Lateral bound', 2, '4 each side — stick the landing', ['lateral', 'plyometric'], 60),
        p('Banded lateral shuffle step', 2, '6 each side', ['lateral', 'change-of-direction']),
      ],
    },
    'full-back-line': {
      title: 'Full-back line — jockey, brake & turn',
      why: 'Marking inside forwards means short reactive bursts, braking and turning to chase.',
      exercises: [
        p('Lateral shuffle — 2 out, 1 back', 2, '0–13 m', ['lateral', 'change-of-direction'], 90),
        p('45-degree cut to sprint', 2, '2 each side @ 90%', ['change-of-direction', 'acceleration'], 90),
      ],
    },
    'half-back-line': {
      title: 'Half-back line — break & support runs',
      why: 'Half-backs repeatedly turn defence into attack: get up, accelerate and carry.',
      exercises: [
        p('Half-kneeling start acceleration', 1, '3 reps', ['acceleration'], 90),
        p('Crossover bound', 1, '3 × 20 m each side', ['lateral', 'plyometric'], 90),
      ],
    },
    midfield: {
      title: sport === 'football' ? 'Midfield — high catch & breaking ball' : 'Midfield — breaking ball & carries',
      why:
        sport === 'football'
          ? 'Midfielders contest kick-outs in the air and break ball at pace, then keep running.'
          : 'Midfielders win breaking ball, turn and drive on — repeat efforts all game.',
      exercises: [
        p('Single-leg pogo jumps', 2, '8 each side', ['plyometric', 'calf']),
        p('Depth switches (boom booms)', 2, '4 each side', ['plyometric'], 60),
        p('2-point acceleration', 1, '3 × 15 m', ['acceleration'], 90),
      ],
    },
    'half-forward-line': {
      title: 'Half-forward line — work-rate & cutting',
      why: 'Half-forwards win ball out the field, track back and cut inside — repeat accelerations and cuts.',
      exercises: [
        p('45-degree cut to sprint', 2, '2 each side @ 90%', ['change-of-direction', 'acceleration'], 90),
        p('Half-kneeling start acceleration', 1, '3 reps', ['acceleration'], 90),
      ],
    },
    'full-forward-line': {
      title: 'Full-forward line — first step to lose your marker',
      why: 'Inside forwards live off the first two or three steps: explosive starts and a sharp cut.',
      exercises: [
        p('2-point acceleration', 1, '4 × 10 m', ['acceleration'], 90),
        p('Banded rocket launchers', 2, '4 each side', ['acceleration', 'power'], 90),
        p('45-degree cut to sprint', 1, '2 each side @ 90%', ['change-of-direction'], 90),
      ],
    },
  };
  const block = blocks[position];
  if (sport === 'hurling' && position !== 'goalkeeper') {
    return {
      ...block,
      title: `${block.title} + striking power`,
      why: `${block.why} Hurlers also need rotational power for striking and a strong grip on the hurl.`,
      exercises: [...block.exercises, p('Medicine ball oblique throw', 2, '6 each side', ['rotation', 'power'])],
    };
  }
  return block;
}

// ---------- Weekly selection ----------

export type PlanItem = { key: SlotKey } & (
  | { kind: 'core'; slot: string; session: CoreSession; minutes: number; changes: string[] }
  | { kind: 'run'; slot: string; run: RunSession; minutes: number; changes: string[] }
  | { kind: 'mas-test'; slot: string; title: string; instructions: string[]; minutes: number; changes: string[] }
);

export const MAS_TEST_ITEM = (reason: string): PlanItem => ({
  key: 'mas-test',
  kind: 'mas-test',
  slot: 'Running test',
  title: '1200 m Time Trial',
  instructions: [
    reason,
    'Warm up well, then run 1200 m as fast as you can at an even pace (e.g. 3 laps of a 400 m track, or a measured loop).',
    'Enter your time in FORGE. It calculates your MAS (1200 m ÷ your time) and sets every interval and aerobic distance from it.',
  ],
  minutes: 25,
  changes: [],
});

export interface PlanInput {
  week: number;
  sport: Sport;
  position: Position;
  wants: PlayerWant[];
  /** Gym/speed sessions per week (2–5). Running is added on top. */
  sessionsPerWeek: number;
  /** Running sessions per week on top of the gym plan (1–3). Default 2. */
  runningSessions?: 1 | 2 | 3;
  /** MAS from the 1200 m test (m/s), or null if not tested yet. */
  mas: number | null;
  maxSpeed: number;
  /** Slots to leave out (e.g. interval running when club training covers hard running). */
  exclude?: SlotKey[];
  /** False when the player has no barbell gym: gym sessions become pitch sessions. */
  hasGym?: boolean;
  /** Lower running volume (first two sets) — goalkeepers, or a low running base in weeks 1–4. */
  reducedRunning?: boolean;
}

type Slot = { key: SlotKey; build: () => PlanItem | null };

/** Target session length: a little shorter by default, shorter still when the player asks. */
export function targetMinutes(wants: PlayerWant[]): number {
  return wants.includes('short-sessions') ? 35 : 45;
}

/** Shortens a session to fit the target: warm-up sets first, then accessory groups. Never touches speed work, main lifts or tests. */
export function trimSession(s: CoreSession, target: number): { session: CoreSession; changes: string[] } {
  const changes: string[] = [];
  let groups = s.groups.map((g) => ({ ...g, exercises: g.exercises.map((e) => ({ ...e })) }));
  const current = () => sessionMinutes({ ...s, groups });

  // 1. Warm-up drills to a single set.
  if (current() > target) {
    const wu = groups.find((g) => g.kind === 'warmup');
    if (wu && wu.exercises.some((e) => e.sets > 1)) {
      wu.exercises = wu.exercises.map((e) => ({ ...e, sets: 1 }));
      changes.push('Warm-up drills cut to one set each');
    }
  }
  // 2. Accessory groups: one set fewer.
  if (current() > target) {
    for (const g of groups.filter((x) => x.accessory)) {
      if (g.exercises.some((e) => e.sets > 1)) {
        const speedWork = (e: Exercise) => e.tags.some((t) => t === 'acceleration' || t === 'max-velocity' || t === 'testing');
        g.exercises = g.exercises.map((e) => (speedWork(e) ? e : { ...e, sets: Math.max(1, e.sets - 1) }));
        changes.push(`${g.title}: one set fewer`);
      }
    }
  }
  // 3. Drop accessory groups entirely, last first — never the warm-up.
  while (current() > target) {
    const protectedTags = new Set(['acceleration', 'max-velocity', 'testing']);
    const idx = groups
      .map((g) => g.accessory === true && g.kind !== 'warmup' && !g.exercises.some((e) => e.tags.some((t) => protectedTags.has(t))))
      .lastIndexOf(true);
    if (idx < 0) break;
    changes.push(`${groups[idx].title} left out to save time`);
    groups = groups.filter((_, i) => i !== idx);
  }
  // 4. Non-key superset exercises with 3+ sets: one set fewer.
  if (current() > target) {
    const key = new Set(['acceleration', 'max-velocity', 'testing']);
    for (const g of groups.filter((x) => x.kind === 'superset')) {
      g.exercises = g.exercises.map((e, i) =>
        i > 0 && e.sets >= 3 && !e.tags.some((t) => key.has(t)) ? { ...e, sets: e.sets - 1 } : e,
      );
    }
    changes.push('Secondary superset exercises one set fewer');
  }
  return { session: { ...s, groups }, changes };
}

/** One core session prepared for a given week (variety + trimmed to the target length). */
export function coreItem(key: SlotKey, id: string, slot: string, target: number, week: number, extraGroup?: ExerciseGroup): PlanItem {
  const base = CORE_BY_ID[id];
  const withExtra = extraGroup ? { ...base, groups: [...base.groups, extraGroup] } : base;
  const { session, changes } = trimSession(withExtra, target);
  return { key, kind: 'core', slot, session, minutes: sessionMinutes(session), changes };
}

export function runItem(key: SlotKey, type: RunType, slot: string, input: PlanInput, reduced: boolean, reducedWhy = 'Goalkeeper volume'): PlanItem | null {
  if (type !== 'tempo' && input.mas === null) return null; // MAS-based runs need the test first (see buildWeek)
  const short = input.wants.includes('short-sessions');
  const r = runSession(type, input.week, input.mas ?? 0, input.maxSpeed, { short, reduced });
  const changes = [...(short ? ['Final set left out (short sessions)'] : []), ...(reduced ? [`${reducedWhy}: first two sets only`] : [])];
  return { key, kind: 'run', slot, run: r, minutes: runMinutes(r) + 10, changes };
}

// ---------- The week: gym first, running on top ----------

/** Hip mobility (Lower Strength & Hip Prep) is done twice a week, always Tuesday and Thursday. */
export const HIP_DAYS = { hips: 1, hips2: 3 } as const;

export type RunKey = 'interval' | 'aerobic' | 'tempo' | 'mas-test';
export const RUN_KEYS: RunKey[] = ['interval', 'aerobic', 'tempo', 'mas-test'];
export const isRunKey = (k: SlotKey): k is RunKey => (RUN_KEYS as SlotKey[]).includes(k);

/**
 * Which running sessions the week gets, in priority order:
 *  1 run → intervals (the most potent for fitness),
 *  2 runs → + aerobic capacity,
 *  3 runs → + extensive tempo.
 * The 1200 m test takes the interval's place until there is a result (and
 * in week 12, the retest). Aerobic capacity needs a MAS, so it is skipped
 * until then. Excluded slots (heavy club running) are left out.
 */
export function runKeysFor(input: Pick<PlanInput, 'runningSessions' | 'mas' | 'week' | 'exclude'>, ignoreExclude = false): RunKey[] {
  const n = input.runningSessions ?? 2;
  const exclude = new Set<SlotKey>(ignoreExclude ? [] : (input.exclude ?? []));
  let pool: RunKey[] = (['interval', 'aerobic', 'tempo'] as RunKey[]).filter((k) => !exclude.has(k));
  if (input.mas === null || input.week === 12) pool = ['mas-test', ...pool.filter((k) => k !== 'interval')];
  if (input.mas === null) pool = pool.filter((k) => k !== 'aerobic');
  return pool.slice(0, n);
}

/** Three runs a week adds leg load, so other sessions are tailored (see buildWeek). */
export const heavyRunningWeek = (input: Pick<PlanInput, 'runningSessions'>) => input.runningSessions === 3;

/**
 * Builds one week's sessions (placed on days by the scheduler):
 *  - Gym and speed sessions from the coach's sheets are the backbone
 *    (count = sessionsPerWeek, in priority order).
 *  - Hip mobility twice (Tue + Thu).
 *  - 1–3 running sessions on top.
 * With three runs the extra leg load is accounted for: aerobic capacity is
 * cut to its first two sets, the plyometric slot uses the lighter Game-Day
 * Primer, and the strength day is trimmed (accessories first) — the interval
 * session and the main lifts stay full quality.
 * Week 1 and week 12 swap the strength day for Testing Day.
 */
export function buildWeek(input: PlanInput): PlanItem[] {
  const { week, position, wants, sport } = input;
  const target = targetMinutes(wants);
  const gk = position === 'goalkeeper';
  const reduced = gk || input.reducedRunning === true;
  const hasGym = input.hasGym !== false;
  const heavy = heavyRunningWeek(input);
  const exclude = new Set<SlotKey>(input.exclude ?? []);
  if (!hasGym) exclude.add('upper');

  // Speed day: COD-heavy roles always do Acceleration & COD; others alternate with Max Velocity.
  const codRole = gk || position === 'full-back-line';
  const speedId = codRole ? 'accel-cod' : week % 2 === 1 ? 'accel-cod' : 'max-velocity';
  const pb = positionBlock(position, sport);
  const posGroup: ExerciseGroup = { label: 'P', kind: 'block', title: pb.title, exercises: pb.exercises };

  const testing = week === 1 || week === 12;
  const strengthId = !hasGym ? 'pitch-prep' : testing ? 'testing-day' : 'full-body-1';
  const plyoId = heavy ? 'game-day-primer' : week % 2 === 1 || week === 12 ? 'plyometric-day' : 'game-day-primer';
  const note = (item: PlanItem, change: string | null) => (change ? { ...item, changes: [change, ...item.changes] } : item);
  const gymSlots: Slot[] = [
    { key: 'speed', build: () => coreItem('speed', speedId, 'Speed', target, week, posGroup) },
    {
      key: 'strength',
      build: () =>
        strengthId === 'testing-day'
          ? coreItem('strength', strengthId, 'Testing', 60, week)
          : note(coreItem('strength', strengthId, 'Strength', heavy ? target - 10 : target, week), heavy ? 'Three runs this week: accessory work trimmed, main lifts kept' : null),
    },
    { key: 'upper', build: () => coreItem('upper', 'upper-body-pump', 'Upper body', target, week) },
    {
      key: 'plyo',
      build: () => note(coreItem('plyo', plyoId, 'Plyometrics', target, week), heavy && (week % 2 === 1 || week === 12) ? 'Three runs this week: the lighter Power Primer replaces Plyometric Day' : null),
    },
    { key: 'speed2', build: () => coreItem('speed2', speedId === 'accel-cod' ? 'max-velocity' : 'accel-cod', 'Speed', target, week) },
  ];

  // Gym priority: base order, then position, then the player's wants (strongest last so it wins).
  const order: SlotKey[] = ['speed', 'strength', 'upper', 'plyo', 'speed2'];
  const promote = (key: SlotKey, to: number) => {
    const i = order.indexOf(key);
    if (i > to) {
      order.splice(i, 1);
      order.splice(to, 0, key);
    }
  };
  if (position === 'full-forward-line') promote('speed2', 2);
  if (gk) promote('plyo', 2);
  if (wants.includes('strength')) promote('upper', 2);
  if (wants.includes('speed')) {
    promote('plyo', 2);
    promote('speed2', 3);
  }

  const count = Math.max(2, Math.min(5, input.sessionsPerWeek));
  const items: PlanItem[] = [];
  for (const key of order) {
    if (items.length >= count) break;
    if (exclude.has(key)) continue;
    const item = gymSlots.find((x) => x.key === key)!.build();
    if (item) items.push(item);
  }

  // Hip mobility twice a week.
  items.push({ ...coreItem('hips', 'lower-strength-prep', 'Hip mobility', target, week) });
  items.push({ ...coreItem('hips2', 'lower-strength-prep', 'Hip mobility', target, week) });

  // Running on top.
  for (const key of runKeysFor(input)) {
    if (key === 'mas-test') {
      items.push(MAS_TEST_ITEM(input.mas === null ? 'No 1200 m result yet — this sets your personal running distances.' : 'Week 12 retest — compare with your first result.'));
      continue;
    }
    const cut = key === 'aerobic' && heavy && !reduced;
    const item = runItem(key, key, 'Running', input, reduced || cut, cut ? 'Three runs this week' : reduced && !gk ? 'Building your running base' : 'Goalkeeper volume');
    if (item) items.push(item);
  }
  return items;
}
