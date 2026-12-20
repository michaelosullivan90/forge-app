/**
 * Optional "Inter-county" weekly structure for high-level players.
 *
 * Built from what the research and practitioners agree on (see the evidence
 * entries 'high-low-model', 'concurrent-sequencing', 'offseason-detraining',
 * 'malone-2016-positional', 'van-dyk-2019-nordic'):
 *  - High-low: the demanding work (sprinting, heavy lifting, plyometrics,
 *    intervals) is grouped onto the same days, with low-load days between,
 *    so the hard days are done fresh and the body recovers in between.
 *  - Two sprint exposures a week (acceleration + max velocity), so top speed
 *    is touched regularly — speed is among the first qualities to drop when
 *    players stop training.
 *  - On a shared day, speed comes before the gym, and leg strength is kept
 *    apart from hard interval running by about a day (less interference).
 *  - Gym first: running is 1–3 sessions on top (the player's choice), each
 *    attached to a day so the week keeps two full rest days.
 *  - Hip mobility (Lower Strength & Hip Prep) twice a week, Tue + Thu.
 *  - Uses only the player's own sessions (coach sheets + running
 *    spreadsheets). Week-to-week variety comes from rotating those sessions:
 *    the two speed sessions swap days each week, and Friday alternates the
 *    Plyometric Day (heavier week) with the Game-Day Primer (lighter week).
 *  - The Ashbourne off-feet bike session lives in the session bank as an
 *    optional swap; it is not part of the plan.
 * There is no published inter-county template; this is FORGE's synthesis
 * and must be reviewed by a qualified S&C coach.
 */
import { coreItem, heavyRunningWeek, MAS_TEST_ITEM, positionBlock, runItem, runKeysFor, type PlanInput, type RunKey } from './weekPlan';
import { planItemToSession, STRETCH, type AdaptContext } from './sessionAdapter';
import type { RunPrescription, Session, SessionBlock, SlotKey, Weekday } from '@/types';
import type { ExerciseGroup } from '@/types/core';

export interface EliteDay {
  weekday: Weekday;
  session: Session;
  note: string;
}

/** Off-feet conditioning from the Ashbourne off-season S&C sheet. */
export function bikeSession(week: number, id: string, optional = false): Session {
  const item: RunPrescription = {
    type: 'run',
    name: 'Bike: 90 s hard — aim to hit 1 km',
    intensity: 'high-intensity',
    sets: 1,
    repsPerSet: 12,
    durationSec: 90,
    effortTarget: 'Hard but repeatable — aim for 1 km in every 90 s rep',
    recoverySec: 60,
    recoveryType: 'standing',
    setRecoverySec: 0,
    description: '12 × 90 s on the bike aiming to cover 1 km each rep, 60 s easy spin between. Off-feet, so it builds your engine without running impact.',
    cues: ['Hold the same output every rep', 'Stay seated, smooth cadence', 'Easy spin in the 60 s, don’t stop'],
    progression: 'When you hit 1 km in all 12 reps, add a little resistance.',
    regression: 'Drop to 8–10 reps, or aim for 0.9 km.',
    target: '1 km in each 90 s rep (about 40 km/h on a watt/air bike readout)',
    gpsSuitable: false,
  };
  return {
    id,
    week,
    slot: 'bike',
    title: optional ? 'Optional: Off-Feet Bike' : 'Off-Feet Bike Conditioning',
    category: 'aerobic-capacity',
    intensity: 'moderate',
    purpose: 'Aerobic power on the bike — fitness without running impact (Ashbourne off-season sheet).',
    adaptation: 'From your Ashbourne off-season S&C sheet (Sunday off-feet conditioning).',
    planContext: `Week ${week}`,
    durationMin: 40,
    equipment: ['bike'],
    warmUp: [{ name: 'Easy cycle', detail: '5 minutes easy spinning', durationSec: 300 }],
    blocks: [{ id: 'bike', title: 'Bike intervals', kind: 'conditioning', items: [item] }],
    coolDown: STRETCH,
    targetRpe: [7, 8],
    evidence: ['off-feet-bike', 'buchheit-laursen-2013'],
  };
}

const letters = (blocks: SessionBlock[]) => blocks.filter((b) => b.label && /^[A-Z]$/.test(b.label)).length;

/** Two sessions done back-to-back (speed first, then gym): one warm-up, lettered supersets continue A, B, C… */
export function combine(a: Session, b: Session, opts: { id: string; slot: SlotKey; title: string; purpose: string }): Session {
  const offset = letters(a.blocks);
  const second = b.blocks
    .filter((x) => x.id !== 'g-warm-up')
    .map((x) => {
      if (!x.label || !/^[A-Z]$/.test(x.label)) return { ...x, id: `b-${x.id}` };
      const label = String.fromCharCode(x.label.charCodeAt(0) + offset);
      return { ...x, id: `b-${x.id}`, label, title: x.title.replace(/^Superset [A-Z]/, `Superset ${label}`) };
    });
  return {
    ...a,
    id: opts.id,
    slot: opts.slot,
    title: opts.title,
    purpose: opts.purpose,
    intensity: [a.intensity, b.intensity].includes('high') ? 'high' : [a.intensity, b.intensity].includes('moderate') ? 'moderate' : 'low',
    warmUp: a.warmUp.length ? a.warmUp : b.warmUp,
    blocks: [...a.blocks.map((x) => ({ ...x, id: `a-${x.id}` })), ...second],
    coolDown: b.coolDown,
    equipment: [...new Set([...a.equipment, ...b.equipment])],
    testIds: [...(a.testIds ?? []), ...(b.testIds ?? [])].length ? [...(a.testIds ?? []), ...(b.testIds ?? [])] : undefined,
    durationMin: a.durationMin + b.durationMin - 5,
    targetRpe: [Math.max(a.targetRpe[0], b.targetRpe[0]), Math.max(a.targetRpe[1], b.targetRpe[1])],
    evidence: [...new Set(['high-low-model', 'concurrent-sequencing', ...a.evidence, ...b.evidence])],
    positionNote: a.positionNote ?? b.positionNote,
    parts: [...(a.parts ?? [a.slot]), ...(b.parts ?? [b.slot])],
  };
}

/** Short name used when sessions share a day ("Max Velocity + Strength"). */
export function shortTitle(x: Session): string {
  switch (x.slot) {
    case 'speed':
    case 'speed2':
      return /max/i.test(x.title) ? 'Max Velocity' : 'Acceleration';
    case 'strength':
      return /testing/i.test(x.title) ? 'Testing Day' : /pitch/i.test(x.title) ? 'Pitch Prep' : 'Strength';
    case 'upper':
      return 'Upper Body';
    case 'plyo':
      return /primer/i.test(x.title) ? 'Power Primer' : 'Plyometrics';
    case 'hips':
    case 'hips2':
      return 'Hip Mobility';
    case 'interval':
      return 'Intervals';
    case 'aerobic':
      return 'Aerobic Capacity';
    case 'tempo':
      return 'Tempo';
    case 'mas-test':
      return '1200 m Test';
    default:
      return x.title;
  }
}

/** Joins a day's sessions (already in order) into one session the player does back-to-back. */
export function combineDay(sessions: Session[]): Session {
  if (sessions.length === 1) {
    const only = sessions[0];
    // The Tue/Thu hip days read as "Hip Mobility" everywhere (the sheet's own title stays in the purpose line).
    return only.slot === 'hips' || only.slot === 'hips2' ? { ...only, title: 'Hip Mobility', purpose: `${only.purpose} From your Lower Strength & Hip Prep sheet.` } : only;
  }
  const names = sessions.map(shortTitle);
  return sessions.slice(1).reduce(
    (acc, next) =>
      combine(acc, next, {
        id: sessions[0].id,
        slot: sessions[0].slot,
        title: names.join(' + '),
        purpose: `${names.join(', then ')}. Do them back-to-back in this order, or split morning and evening.`,
      }),
    sessions[0],
  );
}

/**
 * The inter-county week (Mon = 0), all from the player's own sessions:
 *  Mon HIGH  Speed (Acceleration / Max Velocity, alternating) → Full Body Strength & Power
 *  Tue LOW   Hip Mobility (with extensive tempo first when running 3×)
 *  Wed HIGH  MAS intervals (or the 1200 m test) → Upper Body Pump
 *  Thu LOW   Hip Mobility
 *  Fri HIGH  The other speed session → Plyometric Day / Game-Day Primer (alternating)
 *  Sat MOD   Aerobic capacity (when running 2–3×)
 *  Sun       Rest
 * Running: 1 → Wed intervals; 2 → + Sat aerobic capacity; 3 → + Tue tempo,
 * and the extra load is accounted for (aerobic capacity first two sets only,
 * Game-Day Primer every Friday, Monday's gym accessories trimmed).
 * Weeks 1 and 12: Fri becomes Testing Day.
 */
export function eliteWeek(input: PlanInput, ctx: AdaptContext): EliteDay[] {
  const { week } = input;
  const id = (k: string) => `w${week}-${k}`;
  const s = (item: ReturnType<typeof coreItem>, key: string) => ({ ...planItemToSession(item, ctx), id: id(key) });
  const pb = positionBlock(input.position, input.sport);
  const posGroup: ExerciseGroup = { label: 'P', kind: 'block', title: pb.title, exercises: pb.exercises };
  const testing = week === 1 || week === 12;
  const heavy = heavyRunningWeek(input);
  const runs = runKeysFor(input, true);
  const reduced = input.reducedRunning === true;
  const days: EliteDay[] = [];

  // The two speed sessions swap days each week (variety from your own sessions).
  const [monSpeedId, friSpeedId] = week % 2 === 1 ? ['accel-cod', 'max-velocity'] : ['max-velocity', 'accel-cod'];

  // Monday — speed first, then strength (or speed only in testing weeks; Friday tests).
  const monSpeed = s(coreItem('speed', monSpeedId, 'Speed', 35, week, posGroup), 'speed');
  const strengthId = input.hasGym === false ? 'pitch-prep' : 'full-body-1';
  days.push({
    weekday: 0,
    session: testing ? monSpeed : combineDay([monSpeed, s(coreItem('strength', strengthId, 'Strength', heavy ? 35 : 45, week), 'strength')]),
    note: heavy && !testing ? 'High day — speed first while fresh, then the gym (accessories trimmed: you run 3× this week).' : 'High day — speed first while fresh, then the gym.',
  });

  // Running slots: Wed gets intervals / the test; aerobic → Sat; tempo → Tue when there are 3 runs, else Sat.
  const runSession = (key: RunKey): Session | null => {
    if (key === 'mas-test') return s(MAS_TEST_ITEM(input.mas === null ? 'No 1200 m result yet — this sets your personal running distances.' : 'Week 12 retest — compare with your first result.'), 'mas-test');
    const cut = key === 'aerobic' && heavy && !reduced;
    const item = runItem(key, key, 'Running', input, reduced || cut, cut ? 'Three runs this week' : 'Building your running base');
    return item ? s(item, key) : null;
  };
  const wedKey = runs.find((k) => k === 'interval' || k === 'mas-test');
  const satKey = runs.find((k) => k === 'aerobic') ?? (runs.includes('tempo') && !runs.includes('aerobic') ? 'tempo' : undefined);
  const tueKey = runs.includes('tempo') && satKey !== 'tempo' ? 'tempo' : undefined;

  // Tuesday — low day: hip mobility (tempo first when running 3×).
  const hips = s(coreItem('hips', 'lower-strength-prep', 'Hip mobility', 30, week), 'hips');
  const tue = tueKey ? runSession(tueKey) : null;
  days.push({ weekday: 1, session: combineDay(tue ? [tue, hips] : [hips]), note: tue ? 'Low day — easy tempo running, then hip mobility.' : 'Low day — hip mobility.' });

  // Wednesday — intervals (or the 1200 m test) then upper body.
  const wedRun = wedKey ? runSession(wedKey) : null;
  const upper = input.hasGym === false ? null : s(coreItem('upper', 'upper-body-pump', 'Upper body', 40, week), 'upper');
  const wed = [wedRun, upper].filter((x): x is Session => x !== null);
  if (wed.length) days.push({ weekday: 2, session: combineDay(wed), note: wedRun ? 'High day — hard running, then upper body (legs rest from heavy lifting).' : 'Moderate day — upper body.' });

  // Thursday — hip mobility again (twice a week keeps the range you gain).
  days.push({ weekday: 3, session: combineDay([s(coreItem('hips2', 'lower-strength-prep', 'Hip mobility', 30, week), 'hips2')]), note: 'Low day — hip mobility, second time this week.' });

  // Friday — the other speed session, then power (Testing Day in weeks 1 and 12).
  const friSpeed = s(coreItem('speed2', friSpeedId, 'Speed', 35, week), 'speed2');
  const powerId = heavy || week % 2 === 0 ? 'game-day-primer' : 'plyometric-day';
  days.push({
    weekday: 4,
    session: combineDay([
      friSpeed,
      testing
        ? s(coreItem('strength', input.hasGym === false ? 'pitch-prep' : 'testing-day', 'Testing', 60, week), 'strength')
        : s(coreItem('plyo', powerId, 'Power', 30, week), 'plyo'),
    ]),
    note: testing ? 'High day — top-speed sprinting, then your 3RM tests.' : powerId === 'plyometric-day' ? 'High day — speed, then jumps and plyometrics.' : 'High day — speed, then a short power primer (feel fast, not tired).',
  });

  // Saturday — aerobic capacity (or tempo before you have a 1200 m result).
  const sat = satKey ? runSession(satKey) : null;
  if (sat) days.push({ weekday: 5, session: sat, note: heavy && satKey === 'aerobic' ? 'Moderate day — aerobic capacity (first two sets: third run of the week).' : 'Moderate day — aerobic running.' });

  return days;
}
