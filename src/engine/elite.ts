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
 *  - Aerobic fitness is kept up with MAS intervals, aerobic capacity and an
 *    off-feet bike session (Ashbourne sheet) that saves the legs from impact.
 *  - Robustness (hamstring, groin, hips) twice a week.
 *  - Uses only the player's own sessions (coach sheets + running
 *    spreadsheets). Week-to-week variety comes from rotating those sessions:
 *    the two speed sessions swap days each week, and Friday alternates the
 *    Plyometric Day (heavier week) with the Game-Day Primer (lighter week).
 *  - The Ashbourne off-feet bike session is an optional extra on Sunday.
 * There is no published inter-county template; this is FORGE's synthesis
 * and must be reviewed by a qualified S&C coach.
 */
import type { PlanInput } from './weekPlan';
import { coreItem, MAS_TEST_ITEM, positionBlock, runItem } from './weekPlan';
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
  };
}

/**
 * The inter-county week (Mon = 0), all from the player's own sessions:
 *  Mon HIGH  Speed (Acceleration & COD / Max Velocity, alternating) → Full Body Strength & Power
 *  Tue LOW   Extensive tempo → Lower Strength Prep (hips & robustness)
 *  Wed HIGH  MAS intervals → Upper Body Pump
 *  Thu       Rest
 *  Fri HIGH  The other speed session → Plyometric Day / Game-Day Primer (alternating)
 *  Sat MOD   Aerobic capacity (MAS)
 *  Sun       Optional off-feet bike (Ashbourne sheet)
 * Weeks 1 and 12: Fri becomes Testing Day; the 1200 m test replaces Wed
 * intervals when there is no result yet (and in week 12).
 */
export function eliteWeek(input: PlanInput, ctx: AdaptContext): EliteDay[] {
  const { week } = input;
  const id = (k: string) => `w${week}-${k}`;
  const s = (item: ReturnType<typeof coreItem>, key: string) => ({ ...planItemToSession(item, ctx), id: id(key) });
  const pb = positionBlock(input.position, input.sport);
  const posGroup: ExerciseGroup = { label: 'P', kind: 'block', title: pb.title, exercises: pb.exercises };
  const testing = week === 1 || week === 12;
  const days: EliteDay[] = [];

  // The two speed sessions swap days each week (variety from your own sessions).
  const [monSpeedId, friSpeedId] = week % 2 === 1 ? ['accel-cod', 'max-velocity'] : ['max-velocity', 'accel-cod'];
  const speedTitle = (sid: string) => (sid === 'accel-cod' ? 'Acceleration' : 'Max Velocity');

  // Monday — speed first, then strength (or speed only in testing weeks; Friday tests).
  const accel = s(coreItem('speed', monSpeedId, 'Speed', 35, week, posGroup), 'speed');
  const strengthId = input.hasGym === false ? 'pitch-prep' : 'full-body-1';
  days.push({
    weekday: 0,
    session: testing
      ? accel
      : combine(accel, s(coreItem('strength', strengthId, 'Strength', 45, week), 'strength'), {
          id: id('speed'),
          slot: 'speed',
          title: `${speedTitle(monSpeedId)} + Strength`,
          purpose: 'High day: sprint fresh first, then lift heavy. Do them back-to-back, or speed in the morning and gym later.',
        }),
    note: 'High day — speed first while fresh, then the gym.',
  });

  // Tuesday — low day.
  const tempo = runItem('tempo', 'tempo', 'Running', input, input.reducedRunning === true);
  const hips = s(coreItem('hips', 'lower-strength-prep', 'Robustness', 25, week), 'hips');
  days.push({
    weekday: 1,
    session: tempo
      ? combine(s(tempo, 'tempo'), hips, { id: id('tempo'), slot: 'tempo', title: 'Tempo + Robustness', purpose: 'Low day: easy-rhythm running and hip/groin robustness to recover from Monday.' })
      : hips,
    note: 'Low day — recovery running and robustness.',
  });

  // Wednesday — intervals (or the 1200 m test) then upper body.
  const needTest = input.mas === null || week === 12;
  const interval = needTest ? null : runItem('interval', 'interval', 'Running', input, input.reducedRunning === true);
  const wedRun = interval
    ? s(interval, 'interval')
    : s(MAS_TEST_ITEM(week === 12 ? 'Week 12 retest — compare with your first result.' : 'No 1200 m result yet — this sets your personal running distances.'), 'mas-test');
  const upper = input.hasGym === false ? null : s(coreItem('upper', 'upper-body-pump', 'Upper body', 40, week), 'upper');
  days.push({
    weekday: 2,
    session: upper
      ? combine(wedRun, upper, { id: id(wedRun.slot), slot: wedRun.slot, title: `${interval ? 'Intervals' : '1200 m Test'} + Upper Body`, purpose: 'High day: hard running first, then upper body — legs get a day off from heavy lifting before and after.' })
      : wedRun,
    note: 'High day — hard running, then upper body.',
  });

  // Friday — the other speed session, then power (Testing Day in weeks 1 and 12).
  // Power alternates: Plyometric Day (heavier week) / Game-Day Primer (lighter week) — a built-in heavy/light rhythm.
  const maxV = s(coreItem('speed2', friSpeedId, 'Speed', 35, week), 'speed2');
  const powerId = week % 2 === 1 ? 'plyometric-day' : 'game-day-primer';
  days.push({
    weekday: 4,
    session: testing
      ? combine(maxV, s(coreItem('strength', input.hasGym === false ? 'pitch-prep' : 'testing-day', 'Testing', 60, week), 'strength'), {
          id: id('speed2'),
          slot: 'speed2',
          title: input.hasGym === false ? `${speedTitle(friSpeedId)} + Pitch Prep` : `${speedTitle(friSpeedId)} + Testing Day`,
          purpose: 'High day: top-speed sprinting, then your 3RM tests.',
        })
      : combine(maxV, s(coreItem('plyo', powerId, 'Power', 30, week), 'plyo'), {
          id: id('speed2'),
          slot: 'speed2',
          title: `${speedTitle(friSpeedId)} + ${powerId === 'plyometric-day' ? 'Plyometrics' : 'Power Primer'}`,
          purpose: powerId === 'plyometric-day' ? 'High day: sprinting, then jumps and plyometrics (heavier week).' : 'High day: sprinting, then a short power primer (lighter week — feel fast, not tired).',
        }),
    note: 'High day — speed, then power.',
  });

  // Saturday — aerobic capacity (needs MAS) or tempo if not tested yet.
  const aerobic = runItem('aerobic', 'aerobic', 'Running', input, input.reducedRunning === true);
  if (aerobic) days.push({ weekday: 5, session: s(aerobic, 'aerobic'), note: 'Moderate day — aerobic capacity.' });

  // Sunday — optional off-feet bike (Ashbourne sheet). Skip it if you need the rest.
  days.push({ weekday: 6, session: bikeSession(week, id('bike'), true), note: 'Optional — off-feet fitness without running impact. Skip it if you feel run down.' });

  return days;
}
