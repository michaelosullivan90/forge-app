/**
 * Builds a player's full 12-week programme from their profile.
 * Pure functions only — the same profile always produces the same programme.
 */
import { SLOT_LOAD } from '@/data/slotLabels';
import { UNLOAD_WEEKS, WEEK_OBJECTIVES, WEEK_THEMES, phaseForWeek } from '@/data/phases';
import type {
  CustomSession,
  PlanChoice,
  PlanEdits,
  Profile,
  Programme,
  ProgrammeWeek,
  RunIntensity,
  RunPrescription,
  ScheduledSession,
  Session,
  SlotKey,
  Weekday,
} from '@/types';
import { customToSession } from './custom';
import { bikeSession, combineDay, eliteWeek } from './elite';
import { describePlacement, layoutWeek, type Placement } from './scheduler';
import type { LiftMaxes } from './overload';
import { capacityFor, planInputFor } from './pathway';
import { planItemToSession, recoverySession } from './sessionAdapter';
import { buildWeek, coreItem, HIP_DAYS, isRunKey, positionBlock, runItem, targetMinutes, type PlanItem } from './weekPlan';
import type { AdaptContext } from './sessionAdapter';

export const PROGRAMME_WEEKS = 12;

/** Rough running speeds (m/s) used only to estimate session duration. */
const PACE: Record<RunIntensity, number> = {
  easy: 3,
  tempo: 5.5,
  threshold: 4,
  'high-intensity': 5,
  acceleration: 6,
  'max-speed': 7,
  'repeated-effort': 6,
};

export function runWorkSeconds(r: RunPrescription): number {
  return r.durationSec ?? (r.distanceM ?? 0) / PACE[r.intensity];
}

export function runTotalSeconds(r: RunPrescription): number {
  const reps = r.sets * r.repsPerSet;
  const recoveries = r.sets * Math.max(0, r.repsPerSet - 1) * r.recoverySec + Math.max(0, r.sets - 1) * r.setRecoverySec;
  return reps * runWorkSeconds(r) + recoveries;
}

/** Estimates duration from the actual prescription so it never drifts from the content. */
export function estimateDurationMin(session: Session): number {
  let sec = 0;
  for (const w of [...session.warmUp, ...session.coolDown]) sec += w.durationSec ?? 120;
  for (const b of session.blocks) {
    for (const item of b.items) {
      if (item.type === 'exercise') {
        const work = item.holdSec ? item.holdSec * (item.perSide ? 2 : 1) : 40;
        sec += item.sets * work + Math.max(0, item.sets - 1) * item.restSec + 60;
      } else if (item.type === 'run') {
        sec += runTotalSeconds(item) + 60;
      } else {
        sec += 8 * 60;
      }
    }
  }
  return Math.max(15, Math.round(sec / 60 / 5) * 5);
}

export interface BuildOptions {
  /** Maximal aerobic speed (m/s) from the latest 1200 m test. */
  mas?: number | null;
  /** Latest tested 3RMs (kg), used for suggested gym loads. */
  maxes?: LiftMaxes;
  /** The player's own changes to the weekly planner. */
  planEdits?: PlanEdits;
  /** Sessions the player built themselves. */
  customSessions?: CustomSession[];
}

/** Which weekly slot (and so which training load) each library session counts as. */
export const CORE_SLOT: Record<string, SlotKey> = {
  'accel-cod': 'speed',
  'max-velocity': 'speed2',
  'full-body-1': 'strength',
  'testing-day': 'strength',
  'pitch-prep': 'strength',
  'gd1-primer': 'strength',
  'game-day-primer': 'plyo',
  'upper-body-pump': 'upper',
  'plyometric-day': 'plyo',
  'lower-strength-prep': 'hips',
};

const RUN_SLOT = { interval: 'interval', tempo: 'tempo', aerobic: 'aerobic' } as const;

/** Stable id for a session the player put on a day, so completions stay linked to it. */
export function editedSessionId(week: number, weekday: number, choice: PlanChoice): string {
  const what = choice.kind === 'core' ? `core-${choice.id}` : choice.kind === 'run' ? `run-${choice.type}` : choice.kind === 'custom' ? choice.id : choice.kind;
  return `w${week}-d${weekday}-${what}`;
}

/**
 * Applies the player's planner changes to one week. Days not edited keep
 * the plan. A planned session moved to another day keeps its id (so a
 * completion stays linked) and leaves its old day free.
 */
export function applyPlanEdits(
  defaults: ScheduledSession[],
  edits: Record<string, PlanChoice> | undefined,
  build: (choice: PlanChoice, weekday: Weekday) => Session | null,
): ScheduledSession[] {
  if (!edits || Object.keys(edits).length === 0) return defaults;
  const byDay = new Map<number, ScheduledSession>(defaults.map((s) => [s.weekday, s]));
  const editedDays = new Set(Object.keys(edits).map(Number));
  // Moved planned sessions leave their original day (unless that day was edited too).
  for (const choice of Object.values(edits)) {
    if (choice.kind !== 'slot') continue;
    const from = defaults.find((d) => d.session.slot === choice.slot);
    if (from && !editedDays.has(from.weekday)) byDay.delete(from.weekday);
  }
  const usedSlots = new Set<SlotKey>();
  for (const [dayText, choice] of Object.entries(edits)) {
    const weekday = Number(dayText) as Weekday;
    byDay.delete(weekday);
    if (choice.kind === 'rest') continue;
    let session: Session | null = null;
    if (choice.kind === 'slot') {
      if (usedSlots.has(choice.slot)) continue;
      usedSlots.add(choice.slot);
      session = defaults.find((d) => d.session.slot === choice.slot)?.session ?? null;
    } else session = build(choice, weekday);
    if (session) byDay.set(weekday, { session, weekday, scheduleNote: 'You put this session here.', edited: true });
  }
  const out = [...byDay.values()].sort((a, b) => a.weekday - b.weekday);
  // Gentle warning for back-to-back demanding days the player created.
  return out.map((s) => {
    if (!s.edited || s.session.intensity !== 'high') return s;
    const neighbour = out.find((o) => o.session.intensity === 'high' && Math.abs(o.weekday - s.weekday) === 1);
    return neighbour ? { ...s, scheduleWarning: `Next to another demanding day (${neighbour.session.title}). Fine now and then — keep the quality high and sleep well.` } : s;
  });
}

/**
 * Standard week: gym/speed sessions on the player's days, hip mobility
 * Tue + Thu, runs placed by the scheduler. Sessions sharing a day are joined
 * into one, in order (speed → running → gym → hip mobility).
 */
function standardWeek(items: PlanItem[], ctx: AdaptContext, trainingDays: Weekday[], clubDays: Weekday[]): ScheduledSession[] {
  const byKey = new Map(items.map((i) => [i.key, planItemToSession(i, ctx)]));
  const keys = items.map((i) => i.key);
  const hips = keys.filter((k): k is 'hips' | 'hips2' => k === 'hips' || k === 'hips2').map((k) => ({ slot: k, weekday: HIP_DAYS[k] as Weekday }));
  const gym = keys.filter((k) => !isRunKey(k) && k !== 'hips' && k !== 'hips2');
  const runs = keys.filter(isRunKey);
  const days = layoutWeek(gym, runs, hips, trainingDays, clubDays);
  // One representative (hardest) slot per day for the placement notes.
  const rank = { high: 0, moderate: 1, low: 2 } as const;
  const lead = days.map((d) => ({ weekday: d.weekday, slot: [...d.slots].sort((a, b) => rank[SLOT_LOAD[a]] - rank[SLOT_LOAD[b]])[0] }));
  return days.map((d) => {
    const placement: Placement = lead.find((l) => l.weekday === d.weekday)!;
    const { note, warning } = describePlacement(lead, placement, clubDays);
    const sessions = d.slots.map((k) => byKey.get(k)!).filter(Boolean);
    const hipNote = d.slots.some((k) => k === 'hips' || k === 'hips2') ? ' Hip mobility is every Tuesday and Thursday.' : '';
    const clubNote = clubDays.includes(d.weekday) ? ' Do it before or after club training.' : '';
    return { session: combineDay(sessions), weekday: d.weekday, scheduleNote: `${note}${hipNote}${clubNote}`, scheduleWarning: warning };
  });
}

export function buildProgramme(profile: Profile, options: BuildOptions = {}): Programme {
  const mas = options.mas ?? null;
  const pb = positionBlock(profile.position, profile.sport);
  const weeks: ProgrammeWeek[] = [];
  let structureNotes: string[] = [];

  for (let week = 1; week <= PROGRAMME_WEEKS; week++) {
    const { input, notes } = planInputFor(profile, week, mas);
    if (week === 1) structureNotes = notes.filter((n) => !n.startsWith('Low recent running') || capacityFor(profile) === 'low');
    if (week === 1 && profile.level === 'inter-county') structureNotes = ['Inter-county structure: fixed Mon–Sat week with Sunday off. Your training days and gym-sessions setting are not used; your running choice is.', ...structureNotes.filter((n) => n.startsWith('No 1200') || n.startsWith('Three runs'))];
    const phase = phaseForWeek(week);
    const ctx = { week, phaseName: phase.name, theme: WEEK_THEMES[week], positionTitle: pb.title, positionWhy: pb.why, maxes: options.maxes };
    const elite = profile.level === 'inter-county';
    const planned: ScheduledSession[] = elite
      ? eliteWeek(input, ctx).map((d) => ({ session: d.session, weekday: d.weekday, scheduleNote: d.note }))
      : standardWeek(buildWeek(input), ctx, profile.trainingDays, profile.clubTrainingDays);
    const build = (choice: PlanChoice, weekday: Weekday): Session | null => {
      const id = editedSessionId(week, weekday, choice);
      if (choice.kind === 'core') {
        if (!CORE_SLOT[choice.id]) return null;
        const item = coreItem(CORE_SLOT[choice.id], choice.id, 'Your choice', choice.id === 'testing-day' ? 60 : targetMinutes(profile.wants), week);
        return { ...planItemToSession(item, ctx), id };
      }
      if (choice.kind === 'run') {
        const type = choice.type;
        if (type === 'bike') return bikeSession(week, id);
        const item = runItem(RUN_SLOT[type], type, 'Running', input, false);
        return item ? { ...planItemToSession(item, ctx), id } : null;
      }
      if (choice.kind === 'custom') {
        const cs = options.customSessions?.find((c) => c.id === choice.id);
        if (!cs) return null;
        const s = customToSession(cs, ctx, mas, id);
        return { ...s, durationMin: estimateDurationMin(s) };
      }
      return null;
    };
    const sessions = applyPlanEdits(planned, options.planEdits?.[String(week)], build);
    weeks.push({ week, phase, isUnload: UNLOAD_WEEKS.includes(week), theme: WEEK_THEMES[week], objective: WEEK_OBJECTIVES[week], sessions });
  }
  return {
    pathway: profile.pathway,
    capacity: capacityFor(profile),
    clubDays: [...profile.clubTrainingDays].sort((a, b) => a - b),
    structureNotes,
    mas,
    weeks,
  };
}

export function findScheduled(programme: Programme, week: number, weekday: Weekday): ScheduledSession | null {
  const w = programme.weeks.find((x) => x.week === week);
  return w?.sessions.find((s) => s.weekday === weekday) ?? null;
}

// ---------- Adjusted variants (used by the wellness engine) ----------

const REDUCE = (n: number) => Math.max(1, Math.round(n * 0.6));

/**
 * Coach-style "reduced" version of a session: ~40% less volume, intensity
 * targets unchanged so quality is kept. Tests are removed (never test tired).
 */
export function reducedVariant(session: Session): Session {
  const blocks = session.blocks
    .filter((b) => b.kind !== 'test')
    .map((b) => ({
      ...b,
      items: b.items.map((item) => {
        if (item.type === 'exercise') {
          const sets = REDUCE(item.sets);
          return { ...item, sets, suggestion: item.suggestion?.replace(/^(Week \d+: )\d+ ×/, `$1${sets} ×`) };
        }
        if (item.type === 'run') {
          return item.sets > 1
            ? { ...item, sets: REDUCE(item.sets) }
            : item.repsPerSet === 1 && item.durationSec
              ? { ...item, name: `${item.name} (shortened)`, durationSec: Math.round((item.durationSec * 0.6) / 60) * 60 }
              : { ...item, repsPerSet: REDUCE(item.repsPerSet) };
        }
        return item;
      }),
    }));
  return {
    ...session,
    id: `${session.id}--reduced`,
    title: `Reduced: ${session.title}`,
    purpose: `${session.purpose} Volume reduced by about 40% today; keep the same quality and effort targets.`,
    blocks,
    variantOf: session.id,
    testIds: undefined,
    durationMin: Math.max(15, Math.round((session.durationMin * 0.65) / 5) * 5),
  };
}

export function recoveryVariant(_profile: Profile, planned: Session | null, week: number): Session {
  const w = Math.min(PROGRAMME_WEEKS, Math.max(1, week));
  return recoverySession(w, planned ? `${planned.id}--recovery` : `w${w}-recovery-alt`, planned?.id);
}

/** Resolves any session id, including adjusted variants. */
export function getSessionById(programme: Programme, profile: Profile, id: string): Session | null {
  const [baseId, variant] = id.split('--');
  const match = /^w(\d+)-/.exec(baseId);
  const week = match ? Number(match[1]) : 1;
  if (baseId.endsWith('-recovery-alt')) return recoveryVariant(profile, null, week);
  const base = programme.weeks.flatMap((w) => w.sessions).find((s) => s.session.id === baseId)?.session ?? null;
  if (!variant) return base;
  if (variant === 'reduced') return base ? reducedVariant(base) : null;
  if (variant === 'recovery') return recoveryVariant(profile, base, week);
  return null;
}

export function getScheduledById(programme: Programme, id: string): ScheduledSession | null {
  const baseId = id.split('--')[0];
  return programme.weeks.flatMap((w) => w.sessions).find((s) => s.session.id === baseId) ?? null;
}
