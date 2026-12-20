/**
 * The whole-session view of a workout: steps grouped into exercises, so the
 * player can open any exercise in any order and log its sets.
 *
 * Steps come from engine/workout.ts. Sets of one exercise share an itemKey,
 * even inside a superset where they alternate (A1, A2, A1, A2…), so grouping
 * is by itemKey, in the order each exercise first appears.
 */
import type { WorkoutStep } from './workout';

export interface LogGroup {
  key: string;
  /** Section heading: Warm-up, the block title, Running, Cool-down. */
  section: string;
  title: string;
  kind: WorkoutStep['kind'];
  /** Step indices of the work steps (sets, reps, items) in this exercise. */
  steps: number[];
  /** Rest to take after each of those steps (seconds), from the rest step that follows it. */
  restAfter: Record<number, number>;
  /** True for gym sets logged as kg × reps. */
  logged: boolean;
  tracker: boolean;
  testId?: string;
}

export function groupSteps(steps: WorkoutStep[]): LogGroup[] {
  const groups = new Map<string, LogGroup>();
  steps.forEach((st, i) => {
    if (st.isRest) return;
    // Supersets share one itemKey for the whole block, so gym sets are split by exercise name too.
    const key = st.kind === 'set' ? `${st.itemKey}::${st.title}` : st.itemKey;
    let g = groups.get(key);
    if (!g) {
      g = { key, section: st.blockTitle, title: st.title, kind: st.kind, steps: [], restAfter: {}, logged: Boolean(st.log), tracker: Boolean(st.tracker), testId: st.testId };
      groups.set(key, g);
    }
    g.steps.push(i);
    const next = steps[i + 1];
    if (next?.isRest && next.timer?.mode === 'countdown') g.restAfter[i] = next.timer.seconds;
  });
  return [...groups.values()];
}

/** Groups split into sections, keeping the session's order. */
export function sectionsOf(groups: LogGroup[]): { title: string; groups: LogGroup[] }[] {
  const out: { title: string; groups: LogGroup[] }[] = [];
  for (const g of groups) {
    const last = out[out.length - 1];
    if (last && last.title === g.section) last.groups.push(g);
    else out.push({ title: g.section, groups: [g] });
  }
  return out;
}

/** "2/3" style progress for an exercise. */
export function groupProgress(g: LogGroup, completed: number[]): { done: number; total: number } {
  return { done: g.steps.filter((i) => completed.includes(i)).length, total: g.steps.length };
}
