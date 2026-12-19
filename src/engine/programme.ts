/**
 * Builds a player's full 12-week programme from their profile.
 * Pure functions only — the same profile always produces the same programme.
 */
import { TAPER, UNLOAD_WEEKS, WEEK_OBJECTIVES, WEEK_THEMES, phaseForWeek } from '@/data/phases';
import { positionProfile } from '@/data/positions';
import { SLOT_BUILDERS, buildRecovery, type BuildContext } from '@/data/sessionTemplates';
import type {
  Profile,
  Programme,
  ProgrammeWeek,
  RunIntensity,
  RunPrescription,
  ScheduledSession,
  Session,
  Weekday,
} from '@/types';
import { describePlacement, scheduleWeek } from './scheduler';
import { capacityFor, readyForRepeatedSprints, weeklyStructure } from './pathway';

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
  /** Estimated maximal aerobic speed (m/s) from the latest 2 km time trial. */
  mas?: number | null;
}

function contextFor(profile: Profile, week: number, hasStrengthPower: boolean, mas: number | null): BuildContext {
  const isUnload = UNLOAD_WEEKS.includes(week);
  return {
    week,
    pathway: profile.pathway,
    experience: profile.experience,
    capacity: capacityFor(profile),
    sport: profile.sport,
    position: profile.position,
    positionProfile: positionProfile(profile.sport, profile.position),
    equipment: profile.equipment,
    phase: phaseForWeek(week),
    isUnload,
    volume: isUnload ? 0.6 : (TAPER[week] ?? 1),
    theme: WEEK_THEMES[week],
    objective: WEEK_OBJECTIVES[week],
    mas,
    hasStrengthPower,
    readyForRepeatedSprints: readyForRepeatedSprints(profile),
  };
}

function finalise(session: Session): Session {
  return { ...session, durationMin: estimateDurationMin(session) };
}

export function buildProgramme(profile: Profile, options: BuildOptions = {}): Programme {
  const mas = options.mas ?? null;
  const { slots, notes } = weeklyStructure(profile);
  const placements = scheduleWeek(slots, profile.trainingDays, profile.clubTrainingDays);
  const hasStrengthPower = slots.includes('strength-power');
  const weeks: ProgrammeWeek[] = [];

  for (let week = 1; week <= PROGRAMME_WEEKS; week++) {
    const ctx = contextFor(profile, week, hasStrengthPower, mas);
    const sessions: ScheduledSession[] = placements
      .map((p) => {
        const { note, warning } = describePlacement(placements, p, profile.clubTrainingDays);
        return {
          session: finalise(SLOT_BUILDERS[p.slot](ctx)),
          weekday: p.weekday,
          scheduleNote: note,
          scheduleWarning: warning,
        };
      })
      .sort((a, b) => a.weekday - b.weekday);
    weeks.push({ week, phase: ctx.phase, isUnload: ctx.isUnload, theme: ctx.theme, objective: ctx.objective, sessions });
  }
  return {
    pathway: profile.pathway,
    capacity: capacityFor(profile),
    clubDays: [...profile.clubTrainingDays].sort((a, b) => a - b),
    structureNotes: notes,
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
        if (item.type === 'exercise') return { ...item, sets: REDUCE(item.sets) };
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
  const variant: Session = {
    ...session,
    id: `${session.id}--reduced`,
    title: `Reduced: ${session.title}`,
    purpose: `${session.purpose} Volume reduced by about 40% today; keep the same quality and effort targets.`,
    blocks,
    variantOf: session.id,
    testIds: undefined,
  };
  return finalise(variant);
}

export function recoveryVariant(profile: Profile, planned: Session | null, week: number): Session {
  const ctx = contextFor(profile, Math.min(PROGRAMME_WEEKS, Math.max(1, week)), true, null);
  const base = buildRecovery(ctx);
  return finalise({
    ...base,
    id: planned ? `${planned.id}--recovery` : `w${ctx.week}-recovery-alt`,
    variantOf: planned?.id,
  });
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
