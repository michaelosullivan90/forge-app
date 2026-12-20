/**
 * Sessions the player builds themselves (gym or running), turned into the
 * same Session shape as the programme so the workout player, set logging and
 * GPS all work the same way.
 */
import type { CustomRun, CustomSession, RunIntensity, RunPrescription, Session } from '@/types';
import type { CoreSession } from '@/types/core';
import { formatDuration } from '@/utils/date';
import { isBodyweight, repRange } from './overload';
import { formatPace } from './running';
import { planItemToSession, RUN_WARMUP, STRETCH, type AdaptContext } from './sessionAdapter';
import { sessionMinutes } from './weekPlan';

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** "6-8" → "6–8" so rep ranges are read the same as the coach's sheets. */
export function normaliseReps(reps: string): string {
  return reps.trim().replace(/(\d)\s*-\s*(\d)/g, '$1–$2');
}

export const isHold = (reps: string) => /\d\s*s\b/.test(reps);

function gymSession(cs: CustomSession, ctx: AdaptContext): Session {
  const core: CoreSession = {
    id: cs.id,
    title: cs.name,
    category: 'gym',
    purpose: 'Your own session.',
    source: 'your own session',
    groups: [
      {
        label: 'A',
        kind: 'block',
        title: 'Your exercises',
        exercises: cs.exercises.map((e) => ({ name: e.name.trim(), sets: e.sets, reps: normaliseReps(e.reps), restSec: e.restSec, tags: [] })),
      },
    ],
  };
  const s = planItemToSession({ key: 'custom', kind: 'core', slot: 'Your session', session: core, minutes: sessionMinutes(core), changes: [] }, ctx);
  // The player's own numbers: no programme targets, but every loaded set gets kg × reps boxes with last-time suggestions.
  const blocks = s.blocks.map((b) => ({
    ...b,
    items: b.items.map((it) => {
      if (it.type !== 'exercise') return it;
      const range = isHold(it.reps) ? null : repRange(it.reps);
      const bodyweight = isBodyweight({ name: it.name, sets: it.sets, reps: it.reps, tags: [] });
      return {
        ...it,
        suggestion: undefined,
        effort: '',
        log: isHold(it.reps) ? undefined : { key: slug(it.name), repRange: range, increment: /dumbbell|kettlebell|hammer|curl/i.test(it.name) ? 2 : 2.5, bodyweight, startKg: null },
      };
    }),
  }));
  return { ...s, blocks, intensity: 'moderate' };
}

function intensityFor(pct: number | undefined): RunIntensity {
  if (pct === undefined) return 'threshold';
  if (pct >= 100) return 'high-intensity';
  if (pct >= 85) return 'threshold';
  return 'tempo';
}

/** Plain-English label for one run block, e.g. "2 sets × 6 × 200 m". */
export function runLabel(r: CustomRun): string {
  const work = r.distanceM ? `${r.distanceM} m` : r.durationSec ? (r.durationSec >= 60 && r.durationSec % 60 === 0 ? `${r.durationSec / 60} min` : `${r.durationSec} s`) : '';
  return `${r.sets > 1 ? `${r.sets} sets × ` : ''}${r.reps} × ${work}`;
}

/** Personal target from the 1200 m test, when the player set a % of MAS. */
export function runTarget(r: CustomRun, mas: number | null): { text: string; pace: number } | null {
  if (!mas || !r.percentMas) return null;
  const speed = mas * (r.percentMas / 100);
  if (r.distanceM) return { text: `${r.percentMas}% MAS: each ${r.distanceM} m in ${formatDuration(r.distanceM / speed)} (${formatPace(speed)})`, pace: speed };
  if (r.durationSec) return { text: `${r.percentMas}% MAS: cover ${Math.round((speed * r.durationSec) / 5) * 5} m in ${formatDuration(r.durationSec)} (${formatPace(speed)})`, pace: speed };
  return null;
}

function runSessionFrom(cs: CustomSession, ctx: AdaptContext, mas: number | null): Session {
  const items: RunPrescription[] = cs.runs.map((r, i) => {
    const target = runTarget(r, mas);
    const secPerKm = target ? 1000 / target.pace : null;
    return {
      type: 'run',
      name: runLabel(r),
      intensity: intensityFor(r.percentMas),
      sets: Math.max(1, r.sets),
      repsPerSet: Math.max(1, r.reps),
      distanceM: r.distanceM,
      durationSec: r.distanceM ? undefined : r.durationSec,
      effortTarget: r.percentMas ? `${r.percentMas}% of your MAS` : 'Your chosen effort',
      recoverySec: r.recoverySec,
      recoveryType: 'walk',
      setRecoverySec: r.setRecoverySec,
      description: 'Your own running session.',
      cues: [],
      progression: 'Add a rep or a little distance when it feels controlled.',
      regression: 'Take a rep off or add recovery.',
      target: target?.text ?? (r.percentMas && !mas ? 'Do the 1200 m test to turn this % into a personal target.' : undefined),
      targetPace: secPerKm ? { fastSecPerKm: Math.round(secPerKm * 0.97), slowSecPerKm: Math.round(secPerKm * 1.03) } : undefined,
      targetDistanceM: target && !r.distanceM && r.durationSec ? Math.round((target.pace * r.durationSec) / 5) * 5 : undefined,
      targetSec: target && r.distanceM ? Math.round((r.distanceM / target.pace) * 10) / 10 : undefined,
      gpsSuitable: true,
      restAfterSec: i < cs.runs.length - 1 ? 120 : undefined,
    };
  });
  const highest = Math.max(0, ...cs.runs.map((r) => r.percentMas ?? 90));
  return {
    id: cs.id,
    week: ctx.week,
    slot: 'custom',
    title: cs.name,
    category: highest >= 100 ? 'interval' : 'aerobic-capacity',
    intensity: highest >= 100 ? 'high' : 'moderate',
    purpose: 'Your own running session.',
    adaptation: 'Built by you.',
    planContext: `Week ${ctx.week}`,
    durationMin: 0,
    equipment: [],
    warmUp: RUN_WARMUP,
    blocks: [{ id: 'run', title: 'Running', kind: 'conditioning', items }],
    coolDown: STRETCH,
    targetRpe: highest >= 100 ? [8, 9] : [6, 7],
    evidence: [],
  };
}

/** Converts a saved custom session into a playable Session with the given id. */
export function customToSession(cs: CustomSession, ctx: AdaptContext, mas: number | null, id: string): Session {
  const s = cs.type === 'gym' ? gymSession(cs, ctx) : runSessionFrom(cs, ctx, mas);
  return { ...s, id };
}

/** Problems that stop a custom session from being saved (empty = fine). */
export function validateCustom(cs: CustomSession): string[] {
  const errors: string[] = [];
  if (!cs.name.trim()) errors.push('Give the session a name.');
  if (cs.type === 'gym') {
    if (cs.exercises.length === 0) errors.push('Add at least one exercise.');
    cs.exercises.forEach((e, i) => {
      if (!e.name.trim()) errors.push(`Exercise ${i + 1} needs a name.`);
      if (!(e.sets >= 1 && e.sets <= 20)) errors.push(`Exercise ${i + 1}: sets must be 1–20.`);
      if (!e.reps.trim()) errors.push(`Exercise ${i + 1} needs reps (e.g. 8, 6-8, 30 s).`);
    });
  } else {
    if (cs.runs.length === 0) errors.push('Add at least one run.');
    cs.runs.forEach((r, i) => {
      if (!(r.reps >= 1 && r.reps <= 50)) errors.push(`Run ${i + 1}: reps must be 1–50.`);
      if (!(r.sets >= 1 && r.sets <= 10)) errors.push(`Run ${i + 1}: sets must be 1–10.`);
      if (!r.distanceM && !r.durationSec) errors.push(`Run ${i + 1} needs a distance or a time.`);
      if (r.distanceM !== undefined && !(r.distanceM >= 10 && r.distanceM <= 10000)) errors.push(`Run ${i + 1}: distance must be 10–10,000 m.`);
      if (r.durationSec !== undefined && !(r.durationSec >= 5 && r.durationSec <= 3600)) errors.push(`Run ${i + 1}: time must be 5 s–60 min.`);
      if (r.percentMas !== undefined && !(r.percentMas >= 50 && r.percentMas <= 140)) errors.push(`Run ${i + 1}: % MAS must be 50–140.`);
    });
  }
  return errors;
}
