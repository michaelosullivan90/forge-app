/**
 * FORGE wellness & workload rules engine.
 *
 * Deterministic and transparent: the same answers always give the same
 * recommendation, and every recommendation lists the rules that caused it.
 *
 * DECISION TABLE (evaluated in this order; the most restrictive outcome wins)
 * ┌────┬──────────────────────┬───────────────────────────────────────────┬──────────┐
 * │ #  │ Rule                 │ Condition                                 │ Outcome  │
 * ├────┼──────────────────────┼───────────────────────────────────────────┼──────────┤
 * │ S1 │ pain-worsening       │ pain = worsening                          │ stop     │
 * │ S2 │ pain-significant     │ pain = significant                        │ stop     │
 * │ S3 │ illness-systemic     │ illness = systemic (fever, chest, aches)  │ stop     │
 * │ S4 │ illness-minor        │ illness = minor (above-the-neck cold)     │ recovery │
 * │ W1 │ match-recovery       │ recent = match AND planned ≠ low          │ recovery │
 * │ W2 │ hard-session-review  │ recent = hard AND planned = high          │ modify   │
 * │ R1 │ accumulated-fatigue  │ ≥ 3 poor indicators AND planned ≠ low     │ recovery │
 * │ R2 │ several-poor-markers │ 2 poor indicators AND planned = high      │ modify   │
 * │    │                      │ 2 poor indicators, planned not high       │ proceed  │
 * │ R3 │ isolated-marker      │ 1 poor indicator                          │ proceed  │
 * │ —  │ default              │ nothing above applies                     │ proceed  │
 * └────┴──────────────────────┴───────────────────────────────────────────┴──────────┘
 * Mild pain adds a "monitor" note and counts as one poor indicator.
 * Safety rules (S1–S3) stop readiness scoring entirely and cannot be overridden in-app.
 *
 * THRESHOLDS ARE PROVISIONAL. They are a sensible starting point for a
 * prototype, are not clinically validated, and must be reviewed by a qualified
 * coach and tested with real athletes before use.
 */
import type {
  AlternativeKind,
  CheckInAnswers,
  Intensity,
  Recommendation,
  RecommendationLevel,
  RuleResult,
} from '@/types';

/** Provisional thresholds — edit here to tune the engine. */
export const THRESHOLDS = {
  poorSleep: 2, // sleep ≤ 2
  highFatigue: 4, // fatigue ≥ 4
  highSoreness: 4, // soreness ≥ 4
  highStress: 4, // stress ≥ 4
  lowMood: 2, // mood ≤ 2
  lowReadiness: 2, // readiness ≤ 2
  accumulatedCount: 3,
  severalCount: 2,
} as const;

const LEVEL_RANK: Record<RecommendationLevel, number> = { proceed: 0, modify: 1, recovery: 2, stop: 3 };

export interface WellnessInput {
  answers: CheckInAnswers;
  /** Intensity of today's planned session, or null for a planned rest day. */
  plannedIntensity: Intensity | null;
}

/** Lists which answers count as a poor recovery indicator. */
export function poorIndicators(a: CheckInAnswers): string[] {
  const out: string[] = [];
  if (a.sleep <= THRESHOLDS.poorSleep) out.push('Poor sleep');
  if (a.fatigue >= THRESHOLDS.highFatigue) out.push('High fatigue');
  if (a.soreness >= THRESHOLDS.highSoreness) out.push('High muscle soreness');
  if (a.stress >= THRESHOLDS.highStress) out.push('High stress');
  if (a.mood <= THRESHOLDS.lowMood) out.push('Low mood');
  if (a.readiness <= THRESHOLDS.lowReadiness) out.push('Low perceived readiness');
  if (a.pain === 'mild') out.push('Mild pain');
  return out;
}

/**
 * Simple provisional readiness indicator (0–100): each 1–5 answer is mapped so
 * 5 = best, then averaged. It is a summary for the athlete, not a validated score,
 * and it never overrides the rules above.
 */
export function readinessScore(a: CheckInAnswers): number {
  const good = [a.sleep, 6 - a.fatigue, 6 - a.soreness, 6 - a.stress, a.mood, a.readiness];
  const avg = good.reduce((s, v) => s + v, 0) / good.length; // 1..5
  return Math.round(((avg - 1) / 4) * 100);
}

type Rule = (input: WellnessInput, poor: string[]) => RuleResult | null;

// ---- Safety rules (S) ----

export const ruleWorseningPain: Rule = ({ answers }) =>
  answers.pain === 'worsening'
    ? {
        ruleId: 'pain-worsening',
        level: 'stop',
        isSafety: true,
        reason: 'You reported pain that is getting worse. Do not train through it — stop and have it reviewed by a physiotherapist or doctor.',
      }
    : null;

export const ruleSignificantPain: Rule = ({ answers }) =>
  answers.pain === 'significant'
    ? {
        ruleId: 'pain-significant',
        level: 'stop',
        isSafety: true,
        reason: 'You reported significant pain. Today’s planned session should not go ahead. Get it reviewed by a qualified professional before returning to hard training.',
      }
    : null;

export const ruleSystemicIllness: Rule = ({ answers }) =>
  answers.illness === 'systemic'
    ? {
        ruleId: 'illness-systemic',
        level: 'stop',
        isSafety: true,
        reason: 'Symptoms such as fever, chest symptoms or body aches are a reason to rest, not train. Seek medical advice if they are severe or persist.',
      }
    : null;

export const ruleMinorIllness: Rule = ({ answers }) =>
  answers.illness === 'minor'
    ? {
        ruleId: 'illness-minor',
        level: 'recovery',
        isSafety: false,
        reason: 'Minor cold-like symptoms: keep today light. If you feel worse during easy movement, stop and rest.',
      }
    : null;

// ---- Workload rules (W) ----

export const ruleMatchRecovery: Rule = ({ answers, plannedIntensity }) => {
  if (answers.recentLoad !== 'match') return null;
  if (plannedIntensity === 'low' || plannedIntensity === null) {
    return { ruleId: 'match-recovery', level: 'proceed', isSafety: false, reason: 'You played a match recently. Today is already a lighter day, which suits match recovery.' };
  }
  return {
    ruleId: 'match-recovery',
    level: 'recovery',
    isSafety: false,
    reason: 'You played a match recently. Matches are demanding on the legs; a recovery session today protects the quality of your next hard session.',
  };
};

export const ruleHardSession: Rule = ({ answers, plannedIntensity }) => {
  if (answers.recentLoad !== 'hard') return null;
  if (plannedIntensity === 'high') {
    return {
      ruleId: 'hard-session-review',
      level: 'modify',
      isSafety: false,
      reason: 'You trained hard recently and today is another demanding session. A reduced-volume version keeps the quality without stacking fatigue.',
    };
  }
  return { ruleId: 'hard-session-review', level: 'proceed', isSafety: false, reason: 'You trained hard recently; today’s session is lower intensity, so it can go ahead as planned.' };
};

// ---- Recovery-marker rules (R) ----

export const ruleRecoveryMarkers: Rule = ({ plannedIntensity }, poor) => {
  const n = poor.length;
  const list = poor.join(', ').toLowerCase();
  if (n >= THRESHOLDS.accumulatedCount && plannedIntensity !== 'low' && plannedIntensity !== null) {
    return {
      ruleId: 'accumulated-fatigue',
      level: 'recovery',
      isSafety: false,
      reason: `Several recovery markers are poor today (${list}). A recovery session is suggested instead of the planned work.`,
    };
  }
  if (n >= THRESHOLDS.severalCount && plannedIntensity === 'high') {
    return {
      ruleId: 'several-poor-markers',
      level: 'modify',
      isSafety: false,
      reason: `Two recovery markers are poor today (${list}). Reducing volume is a sensible option for a demanding session.`,
    };
  }
  if (n >= THRESHOLDS.severalCount) {
    return {
      ruleId: 'several-poor-markers',
      level: 'proceed',
      isSafety: false,
      reason: `Two recovery markers are below normal (${list}). Today’s session is not high intensity, so it can go ahead — keep the effort controlled and stop early if you feel worse.`,
    };
  }
  if (n >= 1) {
    return {
      ruleId: 'isolated-marker',
      level: 'proceed',
      isSafety: false,
      reason: `One marker is below normal (${list}). A single poor answer is common and is not a reason to change the plan on its own — warm up well and see how you feel.`,
    };
  }
  return null;
};

export const ruleMildPain: Rule = ({ answers }) =>
  answers.pain === 'mild'
    ? {
        ruleId: 'pain-mild',
        level: 'proceed',
        isSafety: false,
        reason: 'Mild pain noted. Monitor it — if it increases during the session or changes how you move, stop.',
      }
    : null;

export const SAFETY_RULES: Rule[] = [ruleWorseningPain, ruleSignificantPain, ruleSystemicIllness];
export const OTHER_RULES: Rule[] = [ruleMinorIllness, ruleMatchRecovery, ruleHardSession, ruleRecoveryMarkers, ruleMildPain];

const ALTERNATIVE: Record<RecommendationLevel, AlternativeKind> = {
  proceed: 'planned',
  modify: 'reduced',
  recovery: 'recovery',
  stop: 'rest',
};

function headline(level: RecommendationLevel, planned: Intensity | null): string {
  if (planned === null && level !== 'stop') return 'Rest day — no session planned';
  switch (level) {
    case 'stop':
      return 'Stop and review — do not train today';
    case 'recovery':
      return 'Recovery session recommended';
    case 'modify':
      return 'Reduced session recommended';
    case 'proceed':
      return 'Good to go — train as planned';
  }
}

export function evaluateCheckIn(input: WellnessInput): Recommendation {
  const poor = poorIndicators(input.answers);

  // 1. Safety checks run first. If any fire, nothing else is scored.
  const safety = SAFETY_RULES.map((r) => r(input, poor)).filter((r): r is RuleResult => r !== null);
  if (safety.length > 0) {
    return {
      level: 'stop',
      alternative: 'rest',
      headline: headline('stop', input.plannedIntensity),
      reasons: safety,
      safetyWarning:
        'FORGE cannot assess pain or illness. Please speak to a physiotherapist, doctor or your team medic before returning to training.',
      allowPlanned: false,
      readinessScore: undefined,
      poorIndicators: poor,
    };
  }

  // 2. Workload and recovery rules. Most restrictive outcome wins.
  const results = OTHER_RULES.map((r) => r(input, poor)).filter((r): r is RuleResult => r !== null);
  const level = results.reduce<RecommendationLevel>(
    (acc, r) => (LEVEL_RANK[r.level] > LEVEL_RANK[acc] ? r.level : acc),
    'proceed',
  );

  // Most restrictive reason first, so the deciding rule is always reasons[0].
  const reasons =
    results.length > 0
      ? [...results].sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level])
      : [{ ruleId: 'default', level: 'proceed' as const, isSafety: false, reason: 'Your answers do not indicate any need to change today’s plan.' }];

  return {
    level: input.plannedIntensity === null ? 'proceed' : level,
    alternative: input.plannedIntensity === null ? 'rest' : ALTERNATIVE[level],
    headline: headline(level, input.plannedIntensity),
    reasons,
    safetyWarning: null,
    allowPlanned: true,
    readinessScore: readinessScore(input.answers),
    poorIndicators: poor,
  };
}

export const DEFAULT_ANSWERS: CheckInAnswers = {
  sleep: 3,
  fatigue: 3,
  soreness: 3,
  stress: 3,
  mood: 3,
  readiness: 3,
  pain: 'none',
  recentLoad: 'light',
  illness: 'none',
};
